import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const message = err instanceof Error ? err.message : 'Internal server error';
  if (env.NODE_ENV !== 'test') {
    console.error('[Express Error]', req.method, req.originalUrl, err);
  }

  if (res.headersSent) return;

  if (req.path.startsWith('/api/')) {
    res.status(500).json({
      error: env.NODE_ENV === 'production' ? 'Internal server error' : message,
    });
    return;
  }

  res.status(500).send(env.NODE_ENV === 'production' ? 'Internal server error' : message);
}
