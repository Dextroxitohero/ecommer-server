import type { ZodError } from 'zod';

export type ErrorCode =
  'VALIDATION_ERROR' | 'NOT_FOUND' | 'CONFLICT' | 'INTERNAL_ERROR' | 'SERVICE_UNAVAILABLE';

export interface ErrorDetail {
  field: string;
  message: string;
}

const STATUS_BY_CODE: Record<ErrorCode, number> = {
  VALIDATION_ERROR: 400,
  NOT_FOUND: 404,
  CONFLICT: 409,
  INTERNAL_ERROR: 500,
  SERVICE_UNAVAILABLE: 503,
};

export class AppError extends Error {
  readonly status: number;

  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly details?: ErrorDetail[],
  ) {
    super(message);
    this.name = 'AppError';
    this.status = STATUS_BY_CODE[code];
  }

  static validation(details?: ErrorDetail[], message = 'Invalid request'): AppError {
    return new AppError('VALIDATION_ERROR', message, details);
  }

  static notFound(message = 'Resource not found'): AppError {
    return new AppError('NOT_FOUND', message);
  }

  static conflict(message: string, details?: ErrorDetail[]): AppError {
    return new AppError('CONFLICT', message, details);
  }

  static unavailable(message = 'Service temporarily unavailable'): AppError {
    return new AppError('SERVICE_UNAVAILABLE', message);
  }
}

export function zodDetails(error: ZodError): ErrorDetail[] {
  return error.issues.map((issue) => {
    // Unknown keys are reported on the parent object; name each offending key.
    if (issue.code === 'unrecognized_keys') {
      return { field: issue.keys.join(','), message: 'Unknown property' };
    }
    return { field: issue.path.join('.') || '(root)', message: issue.message };
  });
}

interface PgLikeError {
  code?: string;
  constraint?: string;
  message?: string;
}

const CONNECTION_ERROR_CODES = new Set([
  'ECONNREFUSED',
  'ECONNRESET',
  'ETIMEDOUT',
  'ENOTFOUND',
  'EHOSTUNREACH',
  'EPIPE',
  '57014', // query_canceled (statement_timeout)
  '57P01', // admin_shutdown
  '57P02', // crash_shutdown
  '57P03', // cannot_connect_now
  '53300', // too_many_connections
  '28P01', // invalid_password
  '28000', // invalid_authorization_specification
  '3D000', // invalid_catalog_name (database does not exist)
]);

const CONNECTION_ERROR_MESSAGES = [
  'connection terminated',
  'timeout exceeded when trying to connect',
  'query read timeout',
  'connection timeout',
];

/** True when the error means PostgreSQL is unreachable or timed out (=> 503). */
export function isDbUnavailableError(err: unknown): boolean {
  if (typeof err !== 'object' || err === null) return false;
  const { code, message } = err as PgLikeError;
  if (code && (CONNECTION_ERROR_CODES.has(code) || code.startsWith('08'))) return true;
  const lower = (message ?? '').toLowerCase();
  return CONNECTION_ERROR_MESSAGES.some((fragment) => lower.includes(fragment));
}

export function isUniqueViolation(err: unknown): err is PgLikeError {
  return typeof err === 'object' && err !== null && (err as PgLikeError).code === '23505';
}

/** Normalizes any thrown value into an AppError safe to serialize to clients. */
export function toAppError(err: unknown): AppError {
  if (err instanceof AppError) return err;
  if (isDbUnavailableError(err)) return AppError.unavailable();
  if (isUniqueViolation(err)) return AppError.conflict('Resource already exists');
  return new AppError('INTERNAL_ERROR', 'Internal server error');
}
