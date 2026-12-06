import { Router } from 'express';
import { AttendanceStatus, EmploymentStatus } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { formatISODateUTC, getMonthBoundaries, parseDateOnlyUTC } from '../utils/datetime.js';

const router = Router();

const markSingleSchema = z.object({
  employeeId: z.string().min(1),
  date: z.string().min(1),
  status: z.nativeEnum(AttendanceStatus),
  notes: z.string().max(300).optional(),
});

const bulkMarkSchema = z.object({
  date: z.string().min(1),
  records: z
    .array(
      z.object({
        employeeId: z.string().min(1),
        status: z.nativeEnum(AttendanceStatus),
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
    const employeeId = req.query.employeeId ? String(req.query.employeeId) : undefined;
    const includeInactive = req.query.includeInactive === 'true';

    const { startDateUTC, endDateUTC } = getMonthBoundaries(year, month);

    const employees = await prisma.employee.findMany({
      where: {
        ...(employeeId ? { id: employeeId } : {}),
        ...(includeInactive ? {} : { status: EmploymentStatus.ACTIVE }),
      },
      orderBy: [{ status: 'asc' }, { employeeCode: 'asc' }],
    });

    const records = await prisma.attendanceRecord.findMany({
      where: {
        date: { gte: startDateUTC, lte: endDateUTC },
        ...(employeeId ? { employeeId } : {}),
      },
      orderBy: [{ date: 'asc' }],
    });

    res.json({
      year,
      month,
      employees: employees.map((e) => ({
        id: e.id,
        employeeCode: e.employeeCode,
        name: e.name,
        status: e.status,
      })),
      records: records.map((r) => ({
        id: r.id,
        employeeId: r.employeeId,
        date: formatISODateUTC(r.date),
        status: r.status,
        notes: r.notes,
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.put('/mark', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const body = markSingleSchema.parse(req.body);
    const date = parseDateOnlyUTC(body.date);

    const saved = await prisma.attendanceRecord.upsert({
      where: {
        employeeId_date: {
          employeeId: body.employeeId,
          date,
        },
      },
      update: {
        status: body.status,
        notes: body.notes ?? null,
      },
      create: {
        employeeId: body.employeeId,
        date,
        status: body.status,
        notes: body.notes ?? null,
      },
    });

    res.json({
      record: {
        id: saved.id,
        employeeId: saved.employeeId,
        date: formatISODateUTC(saved.date),
        status: saved.status,
        notes: saved.notes,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.put('/bulk', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const body = bulkMarkSchema.parse(req.body);
    const date = parseDateOnlyUTC(body.date);

    const saved = await prisma.$transaction(
      body.records.map((item) =>
        prisma.attendanceRecord.upsert({
          where: {
            employeeId_date: {
              employeeId: item.employeeId,
              date,
            },
          },
          update: {
            status: item.status,
            notes: item.notes ?? null,
          },
          create: {
            employeeId: item.employeeId,
            date,
            status: item.status,
            notes: item.notes ?? null,
          },
        })
      )
    );

    res.json({ ok: true, updatedCount: saved.length });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    await prisma.attendanceRecord.delete({ where: { id: String(req.params.id) } });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
