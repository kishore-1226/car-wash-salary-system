import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { EmploymentStatus, Role } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { env } from '../config/env.js';
import { requireAuth, signAuthToken } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';

const router = Router();

const loginSchema = z.object({
  username: z.string().trim().min(2, 'Username is required'),
  password: z.string().min(1, 'Password is required'),
});

const bootstrapAdminSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, 'Username must be at least 3 characters')
    .max(40)
    .regex(/^[a-zA-Z0-9._-]+$/, 'Username can only contain letters, numbers, ., _, -'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(6, 'New password must be at least 6 characters'),
});

function setAuthCookie(res: import('express').Response, token: string) {
  res.cookie(env.cookieName, token, {
    httpOnly: true,
    sameSite: env.nodeEnv === 'production' ? 'none' : 'lax',
    secure: env.nodeEnv === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

router.get('/setup-status', async (_req, res, next) => {
  try {
    const adminCount = await prisma.user.count({ where: { role: Role.ADMIN } });
    res.json({ hasAdmin: adminCount > 0 });
  } catch (err) {
    next(err);
  }
});

router.post('/bootstrap-admin', async (req, res, next) => {
  try {
    const adminCount = await prisma.user.count({ where: { role: Role.ADMIN } });
    if (adminCount > 0) {
      throw new AppError('An admin account already exists. Please log in.', 403);
    }

    const body = bootstrapAdminSchema.parse(req.body);
    const passwordHash = await bcrypt.hash(body.password, 12);

    const user = await prisma.user.create({
      data: {
        username: body.username.toLowerCase(),
        passwordHash,
        role: Role.ADMIN,
        isActive: true,
      },
    });

    const token = signAuthToken(user.id, user.role);
    setAuthCookie(res, token);

    res.status(201).json({
      token,
      user: {
        id: user.id,
        username: user.username,
        role: user.role,
        employeeId: null,
        employee: null,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const body = loginSchema.parse(req.body);
    const user = await prisma.user.findUnique({
      where: { username: body.username.toLowerCase() },
      include: { employee: true },
    });

    if (!user) {
      throw new AppError('Invalid username or password', 401);
    }

    const valid = await bcrypt.compare(body.password, user.passwordHash);
    if (!valid) {
      throw new AppError('Invalid username or password', 401);
    }

    if (!user.isActive) {
      throw new AppError('Your account is deactivated. Please contact the Admin.', 403);
    }

    if (user.role === Role.EMPLOYEE && user.employee?.status !== EmploymentStatus.ACTIVE) {
      throw new AppError('Your employment status is inactive. Please contact the Admin.', 403);
    }

    const token = signAuthToken(user.id, user.role);
    setAuthCookie(res, token);

    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        role: user.role,
        employeeId: user.employee?.id ?? null,
        employee: user.employee
          ? {
              id: user.employee.id,
              employeeCode: user.employee.employeeCode,
              name: user.employee.name,
              phone: user.employee.phone,
              joiningDate: user.employee.joiningDate,
              status: user.employee.status,
            }
          : null,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', (_req, res) => {
  res.clearCookie(env.cookieName, { path: '/' });
  res.json({ ok: true });
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.auth!.userId },
      include: { employee: true },
    });
    if (!user) {
      throw new AppError('User not found', 404);
    }

    res.json({
      user: {
        id: user.id,
        username: user.username,
        role: user.role,
        employeeId: user.employee?.id ?? null,
        employee: user.employee
          ? {
              id: user.employee.id,
              employeeCode: user.employee.employeeCode,
              name: user.employee.name,
              phone: user.employee.phone,
              joiningDate: user.employee.joiningDate,
              status: user.employee.status,
            }
          : null,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/change-password', requireAuth, async (req, res, next) => {
  try {
    const body = changePasswordSchema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { id: req.auth!.userId } });
    if (!user) {
      throw new AppError('User not found', 404);
    }

    const valid = await bcrypt.compare(body.currentPassword, user.passwordHash);
    if (!valid) {
      throw new AppError('Current password is incorrect', 400);
    }

    const passwordHash = await bcrypt.hash(body.newPassword, 12);
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash },
    });

    res.json({ ok: true, message: 'Password updated successfully' });
  } catch (err) {
    next(err);
  }
});

export default router;
