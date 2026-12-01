import { z } from 'zod';
import { SLUG_PATTERN } from '../validation';

/** POST body for categories and brands: exactly { name, slug, isActive }. */
export const catalogItemCreateSchema = z.strictObject({
  name: z
    .string({ message: 'Name is required' })
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(120, 'Name must be at most 120 characters'),
  slug: z
    .string({ message: 'Slug is required' })
    .trim()
    .min(2, 'Slug must be at least 2 characters')
    .max(120, 'Slug must be at most 120 characters')
    .regex(SLUG_PATTERN, 'Invalid slug format'),
  isActive: z.boolean({ message: 'isActive must be a boolean' }),
});
