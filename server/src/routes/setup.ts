import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';

const router = Router();

router.get('/sample-status', requireAuth, requireAdmin, async (_req, res, next) => {
  try {
    const [sampleEmployees, sampleAdvances, sampleExpenses, samplePayments] = await Promise.all([
      prisma.employee.count({ where: { isSample: true } }),
      prisma.advanceTransaction.count({ where: { isSample: true } }),
      prisma.expenseBatch.count({ where: { isSample: true } }),
      prisma.salaryPayment.count({ where: { isSample: true } }),
    ]);

    res.json({
      hasSampleData:
        sampleEmployees > 0 ||
        sampleAdvances > 0 ||
        sampleExpenses > 0 ||
        samplePayments > 0,
      counts: {
        employees: sampleEmployees,
        advances: sampleAdvances,
        expenses: sampleExpenses,
        payments: samplePayments,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/sample-data', requireAuth, requireAdmin, async (_req, res, next) => {
  try {
    await prisma.$transaction(async (tx) => {
      const sampleEmployees = await tx.employee.findMany({
        where: { isSample: true },
        select: { userId: true },
      });
      const sampleUserIds = sampleEmployees.map((e) => e.userId);

      await tx.salaryPayment.deleteMany({ where: { isSample: true } });
      await tx.expenseBatch.deleteMany({ where: { isSample: true } });
      await tx.advanceTransaction.deleteMany({ where: { isSample: true } });
      await tx.attendanceRecord.deleteMany({ where: { isSample: true } });
      await tx.monthlySalaryRate.deleteMany({ where: { isSample: true } });

      if (sampleUserIds.length > 0) {
        await tx.user.deleteMany({ where: { id: { in: sampleUserIds } } });
      }
    });

    res.json({ ok: true, message: 'All sample test data has been removed cleanly.' });
  } catch (err) {
    next(err);
  }
});

export default router;
