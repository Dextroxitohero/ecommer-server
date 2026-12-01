import { z } from 'zod';
import { DEFAULT_PAGE_LIMIT, MAX_PAGE_LIMIT } from '../../shared/pagination';
import { SLUG_PATTERN } from '../../shared/validation';

export const PRODUCT_SORTS = ['newest', 'price_asc', 'price_desc', 'name_asc'] as const;
export type ProductSort = (typeof PRODUCT_SORTS)[number];

const MAX_PRICE_CENTS = 100_000_000;
const MAX_PAGE = 100_000;

/** Query strings arrive as strings; only accept plain base-10 integers. */
function integerParam(name: string, min: number, max: number) {
  return z
    .string({ message: `${name} must be a single integer value` })
    .regex(/^\d{1,9}$/, `${name} must be an integer`)
    .transform(Number)
    .pipe(
      z.number().int().min(min, `${name} must be >= ${min}`).max(max, `${name} must be <= ${max}`),
    );
}

const slugParam = (name: string) =>
  z
    .string({ message: `${name} must be a single value` })
    .max(120, `${name} must be at most 120 characters`)
    .regex(SLUG_PATTERN, `Invalid ${name} slug`);

export const productListQuerySchema = z
  .strictObject({
    q: z
      .string({ message: 'q must be a single value' })
      .trim()
      .max(120, 'q must be at most 120 characters')
      .transform((v) => (v === '' ? undefined : v))
      .optional(),
    category: slugParam('category').optional(),
    brand: slugParam('brand').optional(),
    minPriceCents: integerParam('minPriceCents', 0, MAX_PRICE_CENTS).optional(),
    maxPriceCents: integerParam('maxPriceCents', 0, MAX_PRICE_CENTS).optional(),
    inStock: z
      .enum(['true', 'false'], { message: 'inStock must be "true" or "false"' })
      .transform((v) => v === 'true')
      .optional(),
    sort: z
      .enum(PRODUCT_SORTS, { message: `sort must be one of: ${PRODUCT_SORTS.join(', ')}` })
      .default('newest'),
    page: integerParam('page', 1, MAX_PAGE).default(1),
    limit: integerParam('limit', 1, MAX_PAGE_LIMIT).default(DEFAULT_PAGE_LIMIT),
  })
  .refine(
    (v) =>
      v.minPriceCents === undefined ||
      v.maxPriceCents === undefined ||
      v.minPriceCents <= v.maxPriceCents,
    { message: 'minPriceCents must be <= maxPriceCents', path: ['minPriceCents'] },
  );

export type ProductListQuery = z.output<typeof productListQuerySchema>;

export const productSlugParamsSchema = z.object({
  slug: z.string().max(120, 'Invalid slug').regex(SLUG_PATTERN, 'Invalid slug format'),
});
