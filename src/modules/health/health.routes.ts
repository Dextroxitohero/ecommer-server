import { Router } from 'express';
import { query } from '../../db/executor';
import { AppError } from '../../shared/errors';
import { logger } from '../../shared/logger';

export const healthRouter = Router();

/** Readiness: opens and closes its own DB connection on every call. */
healthRouter.get('/', async (req, res) => {
  try {
    await query('SELECT 1');
  } catch (err) {
    logger.warn('health.db_unavailable', {
      requestId: req.requestId,
      errorCode: (err as { code?: string }).code ?? 'UNKNOWN',
    });
    throw AppError.unavailable('Database unavailable');
  }
  res.status(200).json({ status: 'ok' });
});
