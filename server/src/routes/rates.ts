import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { fromPaise, toPaise } from '../utils/money.js';

const router = Router();

const upsertRateSchema = z.object({
  employeeId: z.string().min(1),
  year: z.number().int().min(2000).max(2100),
  month: z.number().int().min(1).max(12),
  dailyRate: z.number().nonnegative('Daily salary cannot be negative'),
  halfDayRate: z.number().nonnegative('Half-day salary cannot be negative').optional(),
  notes: z.string().max(300).optional(),
});

const bulkRatesSchema = z.object({
  year: z.number().int().min(2000).max(2100),
  month: z.number().int().min(1).max(12),
  rates: z
    .array(
      z.object({
        employeeId: z.string().min(1),
        dailyRate: z.number().nonnegative(),
        halfDayRate: z.number().nonnegative().optional(),
        notes: z.string().max(300).optional(),
      })
    )
    .min(1),
});

router.get('/', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const now = new Date();
    const year = Number(req.query.year || now.getFullYear());
    const month = Number(req.query.month || now.getMonth() + 1);

    const employees = await prisma.employee.findMany({
      include: {
        monthlyRates: {
          where: { year, month },
        },
      },
      orderBy: [{ status: 'asc' }, { employeeCode: 'asc' }],
    });

    res.json({
      year,
      month,
      rates: employees.map((emp) => {
        const rate = emp.monthlyRates[0] ?? null;
        return {
          employeeId: emp.id,
          employeeCode: emp.employeeCode,
          name: emp.name,
          status: emp.status,
          rateConfigured: Boolean(rate),
          dailyRate: rate ? fromPaise(toPaise(rate.dailyRate)) : null,
          halfDayRate: rate ? fromPaise(toPaise(rate.halfDayRate)) : null,
          notes: rate?.notes ?? '',
          updatedAt: rate?.updatedAt ?? null,
        };
      }),
    });
  } catch (err) {
    next(err);
  }
});

router.put('/', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const body = upsertRateSchema.parse(req.body);
    const halfDayRate = body.halfDayRate ?? Math.round((body.dailyRate / 2) * 100) / 100;

    const saved = await prisma.monthlySalaryRate.upsert({
      where: {
        employeeId_year_month: {
          employeeId: body.employeeId,
          year: body.year,
          month: body.month,
        },
      },
      update: {
        dailyRate: body.dailyRate,
        halfDayRate,
        notes: body.notes ?? null,
      },
      create: {
        employeeId: body.employeeId,
        year: body.year,
        month: body.month,
        dailyRate: body.dailyRate,
        halfDayRate,
        notes: body.notes ?? null,
      },
    });

    res.json({
      rate: {
        id: saved.id,
        employeeId: saved.employeeId,
        year: saved.year,
        month: saved.month,
        dailyRate: fromPaise(toPaise(saved.dailyRate)),
        halfDayRate: fromPaise(toPaise(saved.halfDayRate)),
        notes: saved.notes,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.put('/bulk', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const body = bulkRatesSchema.parse(req.body);

    const results = await prisma.$transaction(
      body.rates.map((item) => {
        const halfDayRate =
          item.halfDayRate ?? Math.round((item.dailyRate / 2) * 100) / 100;
        return prisma.monthlySalaryRate.upsert({
          where: {
            employeeId_year_month: {
              employeeId: item.employeeId,
              year: body.year,
              month: body.month,
            },
          },
          update: {
            dailyRate: item.dailyRate,
            halfDayRate,
            notes: item.notes ?? null,
          },
          create: {
            employeeId: item.employeeId,
            year: body.year,
            month: body.month,
            dailyRate: item.dailyRate,
            halfDayRate,
            notes: item.notes ?? null,
          },
        });
      })
    );

    res.json({ ok: true, updatedCount: results.length });
  } catch (err) {
    next(err);
  }
});

export default router;
