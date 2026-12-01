import type { NextFunction, Request, Response } from 'express';
import { AppError, toAppError } from '../shared/errors';
import { logger } from '../shared/logger';
import type { ApiError } from '../shared/types';

/** Unknown routes => JSON 404. */
export function notFoundHandler(_req: Request, _res: Response, next: NextFunction): void {
  next(AppError.notFound('Route not found'));
}

interface BodyParserError {
  type?: string;
  status?: number;
}

function fromBodyParser(err: unknown): AppError | null {
  const type = (err as BodyParserError | null)?.type;
  if (type === 'entity.parse.failed') {
    return AppError.validation([{ field: 'body', message: 'Malformed JSON' }], 'Invalid JSON body');
  }
  if (type === 'entity.too.large') {
    return AppError.validation([{ field: 'body', message: 'Request body too large' }]);
  }
  if (type === 'encoding.unsupported' || type === 'charset.unsupported') {
    return AppError.validation([{ field: 'body', message: 'Unsupported body encoding' }]);
  }
  return null;
}

/** Central error handler: stable ApiError envelope, never SQL, stacks or secrets. */
export function errorHandler(err: unknown, req: Request, res: Response, next: NextFunction): void {
  if (res.headersSent) {
    next(err);
    return;
  }

  const appError = fromBodyParser(err) ?? toAppError(err);

  if (appError.status >= 500) {
    const { name, code, message } = err as { name?: string; code?: string; message?: string };
    logger.error('http.error', {
      requestId: req.requestId,
      status: appError.status,
      errorName: name,
      errorCode: code,
      // DB driver messages describe the failure (no credentials); never log stacks/payloads.
      errorMessage: appError.code === 'INTERNAL_ERROR' ? message : undefined,
    });
  }

  const body: ApiError = { error: { code: appError.code, message: appError.message } };
  if (appError.details && appError.details.length > 0) body.error.details = appError.details;
  res.status(appError.status).json(body);
}
