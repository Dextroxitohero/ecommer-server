import type { z } from 'zod';
import { AppError, zodDetails } from './errors';

/** Parses input with a Zod schema, throwing a 400 AppError with field details on failure. */
export function parseOrThrow<S extends z.ZodType>(schema: S, input: unknown): z.output<S> {
  const result = schema.safeParse(input);
  if (!result.success) throw AppError.validation(zodDetails(result.error));
  return result.data;
}

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
