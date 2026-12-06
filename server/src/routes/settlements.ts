import { Router } from 'express';
import { PaymentMethod } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { getMonthlySummaries } from '../services/salaryEngine.js';
import { combineDateAndTime } from '../utils/datetime.js';
import { fromPaise, toPaise } from '../utils/money.js';

const router = Router();

const paymentSchema = z.object({
  employeeId: z.string().min(1),
  year: z.number().int().min(2000).max(2100),
  month: z.number().int().min(1).max(12),
  amount: z.number().positive('Payment amount must be greater than 0'),
  date: z.string().min(1, 'Payment date is required'),
  time: z.string().min(1, 'Payment time is required'),
  paymentMethod: z.nativeEnum(PaymentMethod),
  notes: z.string().max(400).optional(),
});

router.get('/', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const now = new Date();
    const year = Number(req.query.year || now.getFullYear());
    const month = Number(req.query.month || now.getMonth() + 1);
    const includeInactive = req.query.includeInactive !== 'false';

    const summaries = await getMonthlySummaries(year, month, { includeInactive });

    // For inactive employees, only include them in settlement if they had activity or balance that month
    const filtered = summaries.filter(
      (s) =>
        s.employee.status === 'ACTIVE' ||
        s.presentDays > 0 ||
        s.absentDays > 0 ||
        s.halfDays > 0 ||
        s.totalDeductions > 0 ||
        s.previousPendingBalance !== 0 ||
        s.amountPaid > 0
    );

    res.json({
      year,
      month,
      settlements: filtered,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/payments', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const body = paymentSchema.parse(req.body);
    const paidAt = combineDateAndTime(body.date, body.time);

    const created = await prisma.salaryPayment.create({
      data: {
        employeeId: body.employeeId,
        year: body.year,
        month: body.month,
        amount: body.amount,
        paidAt,
        paymentMethod: body.paymentMethod,
        notes: body.notes?.trim() || null,
      },
      include: {
        employee: { select: { id: true, employeeCode: true, name: true } },
      },
    });

    res.status(201).json({
      payment: {
        id: created.id,
        employeeId: created.employeeId,
        employee: created.employee,
        year: created.year,
        month: created.month,
        amount: fromPaise(toPaise(created.amount)),
        paidAt: created.paidAt.toISOString(),
        paymentMethod: created.paymentMethod,
        notes: created.notes,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/payments/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const body = paymentSchema.parse(req.body);
    const paidAt = combineDateAndTime(body.date, body.time);

    const updated = await prisma.salaryPayment.update({
      where: { id: String(req.params.id) },
      data: {
        employeeId: body.employeeId,
        year: body.year,
        month: body.month,
        amount: body.amount,
        paidAt,
        paymentMethod: body.paymentMethod,
        notes: body.notes?.trim() || null,
      },
    });

    res.json({
      payment: {
        id: updated.id,
        employeeId: updated.employeeId,
        year: updated.year,
        month: updated.month,
        amount: fromPaise(toPaise(updated.amount)),
        paidAt: updated.paidAt.toISOString(),
        paymentMethod: updated.paymentMethod,
        notes: updated.notes,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/payments/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    await prisma.salaryPayment.delete({ where: { id: String(req.params.id) } });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
