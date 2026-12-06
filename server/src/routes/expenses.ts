import { Router } from 'express';
import { ExpenseCategory } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { combineDateAndTime, getMonthBoundaries, parseDateOnlyUTC } from '../utils/datetime.js';
import { fromPaise, splitAmountEqually, toPaise } from '../utils/money.js';

const router = Router();

const expenseBatchSchema = z.object({
  category: z.nativeEnum(ExpenseCategory),
  totalAmount: z.number().positive('Total amount must be greater than 0'),
  date: z.string().min(1, 'Expense date is required'),
  time: z.string().min(1, 'Expense time is required'),
  participantEmployeeIds: z
    .array(z.string().min(1))
    .min(1, 'Select at least one participating employee'),
  notes: z.string().max(400).optional(),
  allowDuplicate: z.boolean().optional().default(false),
});

router.get('/', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const category = req.query.category ? (String(req.query.category) as ExpenseCategory) : undefined;
    const employeeId = req.query.employeeId ? String(req.query.employeeId) : undefined;
    const year = req.query.year ? Number(req.query.year) : undefined;
    const month = req.query.month ? Number(req.query.month) : undefined;
    const fromDate = req.query.fromDate ? String(req.query.fromDate) : undefined;
    const toDate = req.query.toDate ? String(req.query.toDate) : undefined;

    const where: Record<string, unknown> = {};
    if (category) where.category = category;
    if (employeeId) {
      where.allocations = { some: { employeeId } };
    }

    if (fromDate || toDate) {
      const occurredAtFilter: Record<string, Date> = {};
      if (fromDate) {
        const d = parseDateOnlyUTC(fromDate);
        occurredAtFilter.gte = new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 0, 0, 0, 0);
      }
      if (toDate) {
        const d = parseDateOnlyUTC(toDate);
        occurredAtFilter.lte = new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 23, 59, 59, 999);
      }
      where.occurredAt = occurredAtFilter;
    } else if (year && month) {
      const { startTimestamp, endTimestamp } = getMonthBoundaries(year, month);
      where.occurredAt = { gte: startTimestamp, lte: endTimestamp };
    }

    const batches = await prisma.expenseBatch.findMany({
      where,
      include: {
        allocations: {
          include: {
            employee: {
              select: { id: true, employeeCode: true, name: true, status: true },
            },
          },
          orderBy: { employee: { employeeCode: 'asc' } },
        },
      },
      orderBy: [{ occurredAt: 'desc' }, { createdAt: 'desc' }],
    });

    res.json({
      expenses: batches.map((b) => ({
        id: b.id,
        category: b.category,
        totalAmount: fromPaise(toPaise(b.totalAmount)),
        participantCount: b.participantCount,
        perPersonApprox:
          b.participantCount > 0
            ? fromPaise(Math.round(toPaise(b.totalAmount) / b.participantCount))
            : 0,
        occurredAt: b.occurredAt.toISOString(),
        notes: b.notes,
        allocations: b.allocations.map((a) => ({
          id: a.id,
          employeeId: a.employeeId,
          employee: a.employee,
          shareAmount: fromPaise(toPaise(a.shareAmount)),
        })),
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const body = expenseBatchSchema.parse(req.body);
    const uniqueParticipantIds = Array.from(new Set(body.participantEmployeeIds));
    const occurredAt = combineDateAndTime(body.date, body.time);

    if (!body.allowDuplicate) {
      const windowStart = new Date(occurredAt.getTime() - 60 * 1000);
      const windowEnd = new Date(occurredAt.getTime() + 60 * 1000);
      const duplicate = await prisma.expenseBatch.findFirst({
        where: {
          category: body.category,
          totalAmount: body.totalAmount,
          participantCount: uniqueParticipantIds.length,
          occurredAt: { gte: windowStart, lte: windowEnd },
        },
      });
      if (duplicate) {
        throw new AppError(
          'A matching expense entry with the same category, amount, participants, and time already exists. Confirm if you want to record it again.',
          409,
          { code: 'DUPLICATE_WARNING' }
        );
      }
    }

    const shares = splitAmountEqually(body.totalAmount, uniqueParticipantIds.length);

    const created = await prisma.expenseBatch.create({
      data: {
        category: body.category,
        totalAmount: body.totalAmount,
        occurredAt,
        participantCount: uniqueParticipantIds.length,
        notes: body.notes?.trim() || null,
        allocations: {
          create: uniqueParticipantIds.map((employeeId, idx) => ({
            employeeId,
            shareAmount: shares[idx],
            occurredAt,
          })),
        },
      },
      include: {
        allocations: {
          include: {
            employee: { select: { id: true, employeeCode: true, name: true } },
          },
        },
      },
    });

    res.status(201).json({
      expense: {
        id: created.id,
        category: created.category,
        totalAmount: fromPaise(toPaise(created.totalAmount)),
        participantCount: created.participantCount,
        occurredAt: created.occurredAt.toISOString(),
        notes: created.notes,
        allocations: created.allocations.map((a) => ({
          id: a.id,
          employeeId: a.employeeId,
          employee: a.employee,
          shareAmount: fromPaise(toPaise(a.shareAmount)),
        })),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const body = expenseBatchSchema.parse(req.body);
    const uniqueParticipantIds = Array.from(new Set(body.participantEmployeeIds));
    const occurredAt = combineDateAndTime(body.date, body.time);
    const shares = splitAmountEqually(body.totalAmount, uniqueParticipantIds.length);

    const updated = await prisma.$transaction(async (tx) => {
      await tx.expenseAllocation.deleteMany({ where: { batchId: String(req.params.id) } });
      return tx.expenseBatch.update({
        where: { id: String(req.params.id) },
        data: {
          category: body.category,
          totalAmount: body.totalAmount,
          occurredAt,
          participantCount: uniqueParticipantIds.length,
          notes: body.notes?.trim() || null,
          allocations: {
            create: uniqueParticipantIds.map((employeeId, idx) => ({
              employeeId,
              shareAmount: shares[idx],
              occurredAt,
            })),
          },
        },
        include: {
          allocations:
          {
            include: {
              employee: { select: { id: true, employeeCode: true, name: true } },
            },
          },
        },
      });
    });

    res.json({
      expense: {
        id: updated.id,
        category: updated.category,
        totalAmount: fromPaise(toPaise(updated.totalAmount)),
        participantCount: updated.participantCount,
        occurredAt: updated.occurredAt.toISOString(),
        notes: updated.notes,
        allocations: updated.allocations.map((a) => ({
          id: a.id,
          employeeId: a.employeeId,
          employee: a.employee,
          shareAmount: fromPaise(toPaise(a.shareAmount)),
        })),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    await prisma.expenseBatch.delete({ where: { id: String(req.params.id) } });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
