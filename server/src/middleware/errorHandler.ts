import { NextFunction, Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';

export class AppError extends Error {
  statusCode: number;
  details?: unknown;

  constructor(message: string, statusCode = 400, details?: unknown) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
  }
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({ error: err.message, details: err.details });
  }

  if (err instanceof ZodError) {
    const firstIssue = err.issues[0];
    const message = firstIssue
      ? `${firstIssue.path.join('.') || 'Input'}: ${firstIssue.message}`
      : 'Validation failed';
    return res.status(400).json({ error: message, details: err.flatten() });
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      const target = Array.isArray(err.meta?.target) ? err.meta.target.join(', ') : 'field';
      return res.status(409).json({ error: `A record with this ${target} already exists.` });
    }
    if (err.code === 'P2025') {
      return res.status(404).json({ error: 'Requested record was not found.' });
    }
  }

  if (err instanceof Error) {
    console.error('[Server Error]', err);
    return res.status(500).json({ error: err.message || 'Internal server error' });
  }

  return res.status(500).json({ error: 'Internal server error' });
}
