import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { EmploymentStatus, Role } from '@prisma/client';
import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';

export interface AuthContext {
  userId: string;
  username: string;
  role: Role;
  employeeId: string | null;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

interface JwtPayload {
  sub: string;
  role: Role;
}

export function signAuthToken(userId: string, role: Role): string {
  return jwt.sign({ sub: userId, role }, env.jwtSecret, { expiresIn: '7d' });
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const cookieToken = req.cookies?.[env.cookieName] as string | undefined;
    const authHeader = req.headers.authorization;
    const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;
    const token = cookieToken || bearerToken;

    if (!token) {
      return res.status(401).json({ error: 'Authentication required. Please log in.' });
    }

    const decoded = jwt.verify(token, env.jwtSecret) as JwtPayload;
    const user = await prisma.user.findUnique({
      where: { id: decoded.sub },
      include: { employee: true },
    });

    if (!user || !user.isActive) {
      return res.status(401).json({ error: 'Account is inactive or no longer exists.' });
    }

    if (user.role === Role.EMPLOYEE) {
      if (!user.employee || user.employee.status !== EmploymentStatus.ACTIVE) {
        return res.status(403).json({
          error: 'Your employee account has been deactivated. Please contact the Admin.',
        });
      }
    }

    req.auth = {
      userId: user.id,
      username: user.username,
      role: user.role,
      employeeId: user.employee?.id ?? null,
    };

    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired session. Please log in again.' });
  }
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.auth) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  if (req.auth.role !== Role.ADMIN) {
    return res.status(403).json({ error: 'Admin access required for this action.' });
  }
  next();
}

export function requireSelfOrAdmin(paramName = 'id') {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.auth) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    if (req.auth.role === Role.ADMIN) {
      return next();
    }
    const targetEmployeeId = req.params[paramName];
    if (!req.auth.employeeId || req.auth.employeeId !== targetEmployeeId) {
      return res.status(403).json({
        error: 'Access denied. You can only view your own employee records.',
      });
    }
    next();
  };
}
