import { Router } from 'express';
import { AttendanceStatus } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { getMonthlySummaries } from '../services/salaryEngine.js';
import { formatISODateUTC, getMonthBoundaries, parseDateOnlyUTC } from '../utils/datetime.js';
import { fromPaise, toPaise } from '../utils/money.js';

const router = Router();

function resolveDateRange(req: import('express').Request) {
  const now = new Date();
  const year = Number(req.query.year || now.getFullYear());
  const month = Number(req.query.month || now.getMonth() + 1);
  const fromDateStr = req.query.fromDate ? String(req.query.fromDate) : undefined;
  const toDateStr = req.query.toDate ? String(req.query.toDate) : undefined;
  const employeeId = req.query.employeeId ? String(req.query.employeeId) : undefined;

  if (fromDateStr || toDateStr) {
    const startUTC = fromDateStr
      ? parseDateOnlyUTC(fromDateStr)
      : new Date(Date.UTC(year, month - 1, 1));
    const endUTC = toDateStr
      ? parseDateOnlyUTC(toDateStr)
      : new Date(Date.UTC(year, month, 0));
    const startTS = new Date(
      startUTC.getUTCFullYear(),
      startUTC.getUTCMonth(),
      startUTC.getUTCDate(),
      0,
      0,
      0,
      0
    );
    const endTS = new Date(
      endUTC.getUTCFullYear(),
      endUTC.getUTCMonth(),
      endUTC.getUTCDate(),
      23,
      59,
      59,
      999
    );
    return { year, month, employeeId, startUTC, endUTC, startTS, endTS, isCustomRange: true };
  }

  const { startDateUTC, endDateUTC, startTimestamp, endTimestamp } = getMonthBoundaries(year, month);
  return {
    year,
    month,
    employeeId,
    startUTC: startDateUTC,
    endUTC: endDateUTC,
    startTS: startTimestamp,
    endTS: endTimestamp,
    isCustomRange: false,
  };
}

router.get('/:type', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const type = req.params.type;
    const { year, month, employeeId, startUTC, endUTC, startTS, endTS } = resolveDateRange(req);

    if (type === 'daily-salary' || type === 'daily-attendance') {
      const records = await prisma.attendanceRecord.findMany({
        where: {
          date: { gte: startUTC, lte: endUTC },
          ...(employeeId ? { employeeId } : {}),
        },
        include: {
          employee: { select: { id: true, employeeCode: true, name: true, status: true } },
        },
        orderBy: [{ date: 'desc' }, { employee: { employeeCode: 'asc' } }],
      });

      const rates = await prisma.monthlySalaryRate.findMany({
        where: employeeId ? { employeeId } : undefined,
      });
      const rateMap = new Map(
        rates.map((r) => [`${r.employeeId}:${r.year}-${r.month}`, r])
      );

      const rows = records.map((rec) => {
        const y = rec.date.getUTCFullYear();
        const m = rec.date.getUTCMonth() + 1;
        const rate = rateMap.get(`${rec.employeeId}:${y}-${m}`);
        const dailyRate = rate ? fromPaise(toPaise(rate.dailyRate)) : 0;
        const halfDayRate = rate ? fromPaise(toPaise(rate.halfDayRate)) : 0;
        let salaryEarned = 0;
        if (rec.status === AttendanceStatus.PRESENT) salaryEarned = dailyRate;
        else if (rec.status === AttendanceStatus.HALF_DAY) salaryEarned = halfDayRate;

        return {
          id: rec.id,
          date: formatISODateUTC(rec.date),
          employeeId: rec.employeeId,
          employeeCode: rec.employee.employeeCode,
          employeeName: rec.employee.name,
          status: rec.status,
          dailyRate,
          salaryEarned,
          notes: rec.notes ?? '',
        };
      });

      return res.json({ type, rows });
    }

    if (type === 'monthly-salary' || type === 'employee-deduction') {
      const summaries = await getMonthlySummaries(year, month, {
        employeeId,
        includeInactive: true,
      });

      const relevant = summaries.filter(
        (s) =>
          s.employee.status === 'ACTIVE' ||
          s.grossEarned > 0 ||
          s.totalDeductions > 0 ||
          s.remainingBalance !== 0 ||
          s.amountPaid > 0
      );

      if (type === 'monthly-salary') {
        return res.json({
          type,
          rows: relevant.map((s) => ({
            employeeId: s.employee.id,
            employeeCode: s.employee.employeeCode,
            employeeName: s.employee.name,
            status: s.employee.status,
            dailyRate: s.dailyRate,
            presentDays: s.presentDays,
            absentDays: s.absentDays,
            halfDays: s.halfDays,
            grossEarned: s.grossEarned,
            totalDeductions: s.totalDeductions,
            previousPendingBalance: s.previousPendingBalance,
            netPayable: s.netPayable,
            amountPaid: s.amountPaid,
            remainingBalance: s.remainingBalance,
          })),
        });
      }

      return res.json({
        type,
        rows: relevant.map((s) => ({
          employeeId: s.employee.id,
          employeeCode: s.employee.employeeCode,
          employeeName: s.employee.name,
          absentDays: s.absentDays,
          leaveNotEarned: s.leaveNotEarned,
          dailyAdvance: s.dailyAdvance,
          mobileRecharge: s.mobileRecharge,
          emergencyAdvance: s.emergencyAdvance,
          dailyFood: s.dailyFood,
          monthlyRice: s.monthlyRice,
          gas: s.gas,
          totalDeductions: s.totalDeductions,
        })),
      });
    }

    if (type === 'advance') {
      const advances = await prisma.advanceTransaction.findMany({
        where: {
          occurredAt: { gte: startTS, lte: endTS },
          ...(employeeId ? { employeeId } : {}),
        },
        include: {
          employee: { select: { id: true, employeeCode: true, name: true } },
        },
        orderBy: { occurredAt: 'desc' },
      });

      return res.json({
        type,
        rows: advances.map((a) => ({
          id: a.id,
          occurredAt: a.occurredAt.toISOString(),
          employeeId: a.employeeId,
          employeeCode: a.employee.employeeCode,
          employeeName: a.employee.name,
          category: a.category,
          amount: fromPaise(toPaise(a.amount)),
          notes: a.notes ?? '',
        })),
      });
    }

    if (type === 'food-expense') {
      const allocations = await prisma.expenseAllocation.findMany({
        where: {
          occurredAt: { gte: startTS, lte: endTS },
          ...(employeeId ? { employeeId } : {}),
        },
        include: {
          employee: { select: { id: true, employeeCode: true, name: true } },
          batch: true,
        },
        orderBy: [{ occurredAt: 'desc' }, { employee: { employeeCode: 'asc' } }],
      });

      return res.json({
        type,
        rows: allocations.map((al) => ({
          id: al.id,
          batchId: al.batchId,
          occurredAt: al.occurredAt.toISOString(),
          employeeId: al.employeeId,
          employeeCode: al.employee.employeeCode,
          employeeName: al.employee.name,
          category: al.batch.category,
          totalBatchAmount: fromPaise(toPaise(al.batch.totalAmount)),
          participantCount: al.batch.participantCount,
          shareAmount: fromPaise(toPaise(al.shareAmount)),
          notes: al.batch.notes ?? '',
        })),
      });
    }

    if (type === 'payment-history') {
      const payments = await prisma.salaryPayment.findMany({
        where: {
          ...(req.query.fromDate || req.query.toDate
            ? { paidAt: { gte: startTS, lte: endTS } }
            : { year, month }),
          ...(employeeId ? { employeeId } : {}),
        },
        include: {
          employee: { select: { id: true, employeeCode: true, name: true } },
        },
        orderBy: { paidAt: 'desc' },
      });

      return res.json({
        type,
        rows: payments.map((p) => ({
          id: p.id,
          paidAt: p.paidAt.toISOString(),
          salaryMonth: `${String(p.month).padStart(2, '0')}/${p.year}`,
          employeeId: p.employeeId,
          employeeCode: p.employee.employeeCode,
          employeeName: p.employee.name,
          paymentMethod: p.paymentMethod,
          amount: fromPaise(toPaise(p.amount)),
          notes: p.notes ?? '',
        })),
      });
    }

    throw new AppError(`Unknown report type: "${type}"`, 400);
  } catch (err) {
    next(err);
  }
});

export default router;
