import { Router } from 'express';
import { AdvanceCategory } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { combineDateAndTime, getMonthBoundaries, parseDateOnlyUTC } from '../utils/datetime.js';
import { fromPaise, toPaise } from '../utils/money.js';

const router = Router();

const advancePayloadSchema = z.object({
  employeeId: z.string().min(1),
  category: z.nativeEnum(AdvanceCategory),
  amount: z.number().positive('Advance amount must be greater than 0'),
  date: z.string().min(1, 'Transaction date is required'),
  time: z.string().min(1, 'Transaction time is required'),
  notes: z.string().max(400).optional(),
  allowDuplicate: z.boolean().optional().default(false),
});

router.get('/', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const employeeId = req.query.employeeId ? String(req.query.employeeId) : undefined;
    const category = req.query.category ? (String(req.query.category) as AdvanceCategory) : undefined;
    const year = req.query.year ? Number(req.query.year) : undefined;
    const month = req.query.month ? Number(req.query.month) : undefined;
    const fromDate = req.query.fromDate ? String(req.query.fromDate) : undefined;
    const toDate = req.query.toDate ? String(req.query.toDate) : undefined;

    const where: Record<string, unknown> = {};
    if (employeeId) where.employeeId = employeeId;
    if (category) where.category = category;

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

    const items = await prisma.advanceTransaction.findMany({
      where,
      include: {
        employee: {
          select: { id: true, employeeCode: true, name: true, status: true },
        },
      },
      orderBy: [{ occurredAt: 'desc' }, { createdAt: 'desc' }],
    });

    res.json({
      advances: items.map((item) => ({
        id: item.id,
        employeeId: item.employeeId,
        employee: item.employee,
        category: item.category,
        amount: fromPaise(toPaise(item.amount)),
        occurredAt: item.occurredAt.toISOString(),
        notes: item.notes,
        createdAt: item.createdAt.toISOString(),
        updatedAt: item.updatedAt.toISOString(),
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const body = advancePayloadSchema.parse(req.body);
    const occurredAt = combineDateAndTime(body.date, body.time);

    if (!body.allowDuplicate) {
      const windowStart = new Date(occurredAt.getTime() - 60 * 1000);
      const windowEnd = new Date(occurredAt.getTime() + 60 * 1000);
      const duplicate = await prisma.advanceTransaction.findFirst({
        where: {
          employeeId: body.employeeId,
          category: body.category,
          amount: body.amount,
          occurredAt: { gte: windowStart, lte: windowEnd },
        },
      });
      if (duplicate) {
        throw new AppError(
          'A matching advance with the same employee, category, amount, and time already exists. Confirm if you still want to add a duplicate.',
          409,
          { code: 'DUPLICATE_WARNING' }
        );
      }
    }

    const created = await prisma.advanceTransaction.create({
      data: {
        employeeId: body.employeeId,
        category: body.category,
        amount: body.amount,
        occurredAt,
        notes: body.notes?.trim() || null,
      },
      include: {
        employee: { select: { id: true, employeeCode: true, name: true } },
      },
    });

    res.status(201).json({
      advance: {
        id: created.id,
        employeeId: created.employeeId,
        employee: created.employee,
        category: created.category,
        amount: fromPaise(toPaise(created.amount)),
        occurredAt: created.occurredAt.toISOString(),
        notes: created.notes,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const body = advancePayloadSchema.parse(req.body);
    const occurredAt = combineDateAndTime(body.date, body.time);

    const updated = await prisma.advanceTransaction.update({
      where: { id: String(req.params.id) },
      data: {
        employeeId: body.employeeId,
        category: body.category,
        amount: body.amount,
        occurredAt,
        notes: body.notes?.trim() || null,
      },
      include: {
        employee: { select: { id: true, employeeCode: true, name: true } },
      },
    });

    res.json({
      advance: {
        id: updated.id,
        employeeId: updated.employeeId,
        employee: updated.employee,
        category: updated.category,
        amount: fromPaise(toPaise(updated.amount)),
        occurredAt: updated.occurredAt.toISOString(),
        notes: updated.notes,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    await prisma.advanceTransaction.delete({ where: { id: String(req.params.id) } });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
