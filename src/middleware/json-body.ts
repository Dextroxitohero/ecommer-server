import express, { type NextFunction, type Request, type Response } from 'express';
import { AppError } from '../shared/errors';

export const JSON_BODY_LIMIT = '256kb';

/** Rejects write requests whose Content-Type is not application/json. */
export function requireJsonContentType(req: Request, _res: Response, next: NextFunction): void {
  const hasBody = req.method === 'POST' || req.method === 'PUT' || req.method === 'PATCH';
  if (hasBody && !req.is('application/json')) {
    next(
      AppError.validation(
        [{ field: 'Content-Type', message: 'Content-Type must be application/json' }],
        'Unsupported content type',
      ),
    );
    return;
  }
  next();
}

export const jsonParser = express.json({ limit: JSON_BODY_LIMIT, strict: true });
