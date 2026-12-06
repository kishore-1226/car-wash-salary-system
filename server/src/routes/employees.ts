import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { EmploymentStatus, Role } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAdmin, requireAuth, requireSelfOrAdmin } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { parseDateOnlyUTC } from '../utils/datetime.js';

const router = Router();

const createEmployeeSchema = z.object({
  employeeCode: z.string().trim().min(1, 'Employee ID is required').max(30),
  name: z.string().trim().min(2, 'Employee Name is required').max(100),
  phone: z.string().trim().min(7, 'Valid phone number is required').max(20),
  joiningDate: z.string().min(1, 'Joining Date is required'),
  username: z
    .string()
    .trim()
    .min(3, 'Username must be at least 3 characters')
    .max(40)
    .regex(/^[a-zA-Z0-9._-]+$/, 'Username can only contain letters, numbers, ., _, -'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  status: z.nativeEnum(EmploymentStatus).optional().default(EmploymentStatus.ACTIVE),
});

const updateEmployeeSchema = z.object({
  employeeCode: z.string().trim().min(1).max(30).optional(),
  name: z.string().trim().min(2).max(100).optional(),
  phone: z.string().trim().min(7).max(20).optional(),
  joiningDate: z.string().min(1).optional(),
  username: z
    .string()
    .trim()
    .min(3)
    .max(40)
    .regex(/^[a-zA-Z0-9._-]+$/)
    .optional(),
  password: z.string().min(6).optional(),
  status: z.nativeEnum(EmploymentStatus).optional(),
});

router.get('/', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const statusParam = String(req.query.status || 'ALL').toUpperCase();
    const search = String(req.query.search || '').trim();

    const where: Record<string, unknown> = {};
    if (statusParam === 'ACTIVE' || statusParam === 'INACTIVE') {
      where.status = statusParam as EmploymentStatus;
    }
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { employeeCode: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search, mode: 'insensitive' } },
        { user: { username: { contains: search, mode: 'insensitive' } } },
      ];
    }

    const employees = await prisma.employee.findMany({
      where,
      include: {
        user: {
          select: { id: true, username: true, isActive: true, role: true },
        },
      },
      orderBy: [{ status: 'asc' }, { employeeCode: 'asc' }],
    });

    res.json({
      employees: employees.map((e) => ({
        id: e.id,
        employeeCode: e.employeeCode,
        name: e.name,
        phone: e.phone,
        joiningDate: e.joiningDate,
        status: e.status,
        isSample: e.isSample,
        username: e.user.username,
        createdAt: e.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const body = createEmployeeSchema.parse(req.body);
    const joiningDate = parseDateOnlyUTC(body.joiningDate);
    const username = body.username.toLowerCase();

    const existingUser = await prisma.user.findUnique({ where: { username } });
    if (existingUser) {
      throw new AppError(`Username "${username}" is already taken.`, 409);
    }

    const existingCode = await prisma.employee.findUnique({
      where: { employeeCode: body.employeeCode },
    });
    if (existingCode) {
      throw new AppError(`Employee ID "${body.employeeCode}" already exists.`, 409);
    }

    const passwordHash = await bcrypt.hash(body.password, 12);

    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          username,
          passwordHash,
          role: Role.EMPLOYEE,
          isActive: body.status === EmploymentStatus.ACTIVE,
        },
      });

      return tx.employee.create({
        data: {
          employeeCode: body.employeeCode,
          name: body.name,
          phone: body.phone,
          joiningDate,
          status: body.status,
          userId: user.id,
        },
        include: {
          user: { select: { username: true } },
        },
      });
    });

    res.status(201).json({
      employee: {
        id: created.id,
        employeeCode: created.employeeCode,
        name: created.name,
        phone: created.phone,
        joiningDate: created.joiningDate,
        status: created.status,
        isSample: created.isSample,
        username: created.user.username,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', requireAuth, requireSelfOrAdmin('id'), async (req, res, next) => {
  try {
    const employee = await prisma.employee.findUnique({
      where: { id: String(req.params.id) },
      include: {
        user: { select: { username: true, isActive: true } },
      },
    });

    if (!employee) {
      throw new AppError('Employee not found', 404);
    }

    res.json({
      employee: {
        id: employee.id,
        employeeCode: employee.employeeCode,
        name: employee.name,
        phone: employee.phone,
        joiningDate: employee.joiningDate,
        status: employee.status,
        isSample: employee.isSample,
        username: employee.name,
        createdAt: employee.createdAt,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const body = updateEmployeeSchema.parse(req.body);
    const existing = await prisma.employee.findUnique({
      where: { id: String(req.params.id) },
      include: { user: true },
    });

    if (!existing) {
      throw new AppError('Employee not found', 404);
    }

    const updated = await prisma.$transaction(async (tx) => {
      const userUpdates: Record<string, unknown> = {};
      if (body.username !== undefined) {
        const normalized = body.username.toLowerCase();
        if (normalized !== existing.user.username) {
          const dup = await tx.user.findUnique({ where: { username: normalized } });
          if (dup) {
            throw new AppError(`Username "${normalized}" is already taken.`, 409);
          }
          userUpdates.username = normalized;
        }
      }
      if (body.password !== undefined) {
        userUpdates.passwordHash = await bcrypt.hash(body.password, 12);
      }
      if (body.status !== undefined) {
        userUpdates.isActive = body.status === EmploymentStatus.ACTIVE;
      }

      if (Object.keys(userUpdates).length > 0) {
        await tx.user.update({
          where: { id: existing.userId },
          data: userUpdates,
        });
      }

      return tx.employee.update({
        where: { id: existing.id },
        data: {
          employeeCode: body.employeeCode ?? existing.employeeCode,
          name: body.name ?? existing.name,
          phone: body.phone ?? existing.phone,
          joiningDate: body.joiningDate ? parseDateOnlyUTC(body.joiningDate) : existing.joiningDate,
          status: body.status ?? existing.status,
        },
        include: {
          user: { select: { username: true } },
        },
      });
    });

    res.json({
      employee: {
        id: updated.id,
        employeeCode: updated.employeeCode,
        name: updated.name,
        phone: updated.phone,
        joiningDate: updated.joiningDate,
        status: updated.status,
        isSample: updated.isSample,
        username: updated.name,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const existing = await prisma.employee.findUnique({
      where: { id: String(req.params.id) },
    });
    if (!existing) {
      throw new AppError('Employee not found', 404);
    }

    await prisma.$transaction(async (tx) => {
      await tx.user.delete({ where: { id: existing.userId } });
      await tx.expenseBatch.deleteMany({
        where: {
          allocations: { none: {} },
        },
      });
    });

    res.json({ ok: true, message: 'Employee removed permanently.' });
  } catch (err) {
    next(err);
  }
});

export default router;
