import { Router } from 'express';
import { AttendanceStatus, EmploymentStatus } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { requireAdmin, requireAuth, requireSelfOrAdmin } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { getMonthlySummaries } from '../services/salaryEngine.js';
import { fromPaise, toPaise } from '../utils/money.js';

const router = Router();

router.get('/admin', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const now = new Date();
    const year = Number(req.query.year || now.getFullYear());
    const month = Number(req.query.month || now.getMonth() + 1);

    const todayUTC = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));

    const [activeEmployeesCount, todayAttendance, summaries] = await Promise.all([
      prisma.employee.count({ where: { status: EmploymentStatus.ACTIVE } }),
      prisma.attendanceRecord.findMany({
        where: {
          date: todayUTC,
          employee: { status: EmploymentStatus.ACTIVE },
        },
      }),
      getMonthlySummaries(year, month, { includeInactive: true }),
    ]);

    let presentToday = 0;
    let halfDayToday = 0;
    let absentToday = 0;
    for (const rec of todayAttendance) {
      if (rec.status === AttendanceStatus.PRESENT) presentToday += 1;
      else if (rec.status === AttendanceStatus.HALF_DAY) halfDayToday += 1;
      else if (rec.status === AttendanceStatus.ABSENT) absentToday += 1;
    }

    const activeOrRelevant = summaries.filter(
      (s) =>
        s.employee.status === EmploymentStatus.ACTIVE ||
        s.grossEarned > 0 ||
        s.totalDeductions > 0 ||
        s.remainingBalance !== 0
    );

    let totalSalaryAccumulatedPaise = 0;
    let totalAdvancesGivenPaise = 0;
    let totalFoodExpensesPaise = 0;
    let totalDeductionsPaise = 0;
    let totalPendingSalaryPaise = 0;
    let totalPaidPaise = 0;

    for (const s of activeOrRelevant) {
      totalSalaryAccumulatedPaise += toPaise(s.grossEarned);
      totalAdvancesGivenPaise += toPaise(s.totalAdvances);
      totalFoodExpensesPaise += toPaise(s.totalFood);
      totalDeductionsPaise += toPaise(s.totalDeductions);
      totalPendingSalaryPaise += toPaise(s.remainingBalance);
      totalPaidPaise += toPaise(s.amountPaid);
    }

    res.json({
      year,
      month,
      metrics: {
        totalActiveEmployees: activeEmployeesCount,
        presentToday,
        halfDayToday,
        absentToday,
        unmarkedToday: Math.max(
          0,
          activeEmployeesCount - (presentToday + halfDayToday + absentToday)
        ),
        totalSalaryAccumulated: fromPaise(totalSalaryAccumulatedPaise),
        totalAdvancesGiven: fromPaise(totalAdvancesGivenPaise),
        totalFoodExpenses: fromPaise(totalFoodExpensesPaise),
        totalDeductions: fromPaise(totalDeductionsPaise),
        totalPaid: fromPaise(totalPaidPaise),
        totalPendingSalary: fromPaise(totalPendingSalaryPaise),
      },
      employees: activeOrRelevant,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/my', requireAuth, async (req, res, next) => {
  try {
    if (!req.auth?.employeeId) {
      throw new AppError('This endpoint is for employee accounts only.', 403);
    }
    const now = new Date();
    const year = Number(req.query.year || now.getFullYear());
    const month = Number(req.query.month || now.getMonth() + 1);

    const [summary] = await getMonthlySummaries(year, month, {
      employeeId: req.auth.employeeId,
      includeInactive: true,
    });

    if (!summary) {
      throw new AppError('Employee profile not found', 404);
    }

    res.json({ summary });
  } catch (err) {
    next(err);
  }
});

router.get(
  '/employee/:id',
  requireAuth,
  requireSelfOrAdmin('id'),
  async (req, res, next) => {
    try {
      const now = new Date();
      const year = Number(req.query.year || now.getFullYear());
      const month = Number(req.query.month || now.getMonth() + 1);

      const [summary] = await getMonthlySummaries(year, month, {
        employeeId: String(req.params.id),
        includeInactive: true,
      });

      if (!summary) {
        throw new AppError('Employee not found', 404);
      }

      res.json({ summary });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
