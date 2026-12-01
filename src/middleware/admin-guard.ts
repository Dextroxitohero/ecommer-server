import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env';
import { AppError } from '../shared/errors';

/**
 * The demo admin exists only when NODE_ENV=development AND ENABLE_DEMO_ADMIN=true
 * (loopback bind is enforced at config load). Otherwise admin routes look nonexistent.
 * This is NOT authentication; never expose these routes publicly.
 */
export function adminGuard(_req: Request, _res: Response, next: NextFunction): void {
  if (!env.adminEnabled) {
    next(AppError.notFound('Route not found'));
    return;
  }
  next();
}
