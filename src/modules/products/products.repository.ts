import { query, transaction } from '../../db/executor';
import { pageOffset } from '../../shared/pagination';
import type { ProductListQuery, ProductSort } from './products.schemas';

// ---------------------------------------------------------------------------
// Row shapes (snake_case, as returned by PostgreSQL)
// ---------------------------------------------------------------------------

export interface ProductSummaryRow {
  id: string;
  name: string;
  slug: string;
  description: string;
  status: 'draft' | 'active' | 'archived';
  created_at: Date;
  updated_at: Date;
  category_id: string;
  category_name: string;
  category_slug: string;
  category_is_active: boolean;
  brand_id: string | null;
  brand_name: string | null;
  brand_slug: string | null;
  brand_is_active: boolean | null;
  thumbnail_url: string | null;
  min_price_cents: number | null;
  max_price_cents: number | null;
  in_stock: boolean;
}

export interface VariantJson {
  id: string;
  sku: string;
  size: string | null;
  color: string | null;
  price_cents: number;
  stock: number;
  is_active: boolean;
}

export interface ImageJson {
  id: string;
  url: string;
  alt: string;
  position: number;
}

export interface ProductDetailRow extends ProductSummaryRow {
  variants: VariantJson[];
  images: ImageJson[];
}

// ---------------------------------------------------------------------------
// Constant SQL fragments (user data only ever travels as $n parameters)
// ---------------------------------------------------------------------------

/** Public visibility: active product, active category, active brand if any, >=1 active variant. */
const VISIBILITY = `
  p.status = 'active'
  AND c.is_active
  AND (p.brand_id IS NULL OR b.is_active)
  AND EXISTS (SELECT 1 FROM product_variants pv WHERE pv.product_id = p.id AND pv.is_active)`;

const FROM_PRODUCTS = `
  FROM products p
  JOIN categories c ON c.id = p.category_id
  LEFT JOIN brands b ON b.id = p.brand_id`;

/** Aggregates over ALL active variants and first image, one row per product (no N+1). */
const SUMMARY_LATERALS = `
  LEFT JOIN LATERAL (
    SELECT min(v.price_cents) AS min_price_cents,
           max(v.price_cents) AS max_price_cents,
           coalesce(bool_or(v.stock > 0), false) AS in_stock
    FROM product_variants v
    WHERE v.product_id = p.id AND v.is_active
  ) agg ON true
  LEFT JOIN LATERAL (
    SELECT i.url FROM product_images i
    WHERE i.product_id = p.id
    ORDER BY i.position
    LIMIT 1
  ) thumb ON true`;

const SUMMARY_COLUMNS = `
  p.id, p.name, p.slug, p.description, p.status, p.created_at, p.updated_at,
  c.id AS category_id, c.name AS category_name, c.slug AS category_slug,
  c.is_active AS category_is_active,
  b.id AS brand_id, b.name AS brand_name, b.slug AS brand_slug, b.is_active AS brand_is_active,
  thumb.url AS thumbnail_url,
  agg.min_price_cents, agg.max_price_cents, agg.in_stock`;

/** Sort whitelist; every option ends with a stable tie-breaker on id. */
const ORDER_BY: Record<ProductSort, string> = {
  newest: 'p.created_at DESC, p.id ASC',
  price_asc: 'agg.min_price_cents ASC NULLS LAST, p.id ASC',
  price_desc: 'agg.min_price_cents DESC NULLS LAST, p.id ASC',
  name_asc: 'p.name ASC, p.id ASC',
};

/** Escapes LIKE wildcards so user text is matched literally. */
function likePattern(text: string): string {
  return `%${text.replace(/[\\%_]/g, (ch) => `\\${ch}`)}%`;
}

/** Builds the shared WHERE clause for count and page from validated filters. */
function buildFilters(filters: ProductListQuery): { where: string; params: unknown[] } {
  const params: unknown[] = [];
  const conditions: string[] = [VISIBILITY];
  const param = (value: unknown): string => {
    params.push(value);
    return `$${params.length}`;
  };

  if (filters.q !== undefined) {
    const p = param(likePattern(filters.q));
    conditions.push(`(
      p.name ILIKE ${p} ESCAPE '\\'
      OR p.description ILIKE ${p} ESCAPE '\\'
      OR EXISTS (
        SELECT 1 FROM product_variants sv
        WHERE sv.product_id = p.id AND sv.is_active AND sv.sku ILIKE ${p} ESCAPE '\\'
      )
    )`);
  }

  if (filters.category !== undefined) conditions.push(`c.slug = ${param(filters.category)}`);
  if (filters.brand !== undefined) conditions.push(`b.slug = ${param(filters.brand)}`);

  const hasPriceFilter = filters.minPriceCents !== undefined || filters.maxPriceCents !== undefined;

  if (hasPriceFilter) {
    // Both bounds apply to the SAME active variant; with inStock=true it must also have stock.
    const variantConditions = ['fv.product_id = p.id', 'fv.is_active'];
    if (filters.minPriceCents !== undefined) {
      variantConditions.push(`fv.price_cents >= ${param(filters.minPriceCents)}`);
    }
    if (filters.maxPriceCents !== undefined) {
      variantConditions.push(`fv.price_cents <= ${param(filters.maxPriceCents)}`);
    }
    if (filters.inStock === true) variantConditions.push('fv.stock > 0');
    conditions.push(
      `EXISTS (SELECT 1 FROM product_variants fv WHERE ${variantConditions.join(' AND ')})`,
    );
  } else if (filters.inStock === true) {
    conditions.push(
      'EXISTS (SELECT 1 FROM product_variants sv WHERE sv.product_id = p.id AND sv.is_active AND sv.stock > 0)',
    );
  }

  if (filters.inStock === false) {
    // Product without any active variant in stock.
    conditions.push(
      'NOT EXISTS (SELECT 1 FROM product_variants sv WHERE sv.product_id = p.id AND sv.is_active AND sv.stock > 0)',
    );
  }

  return { where: conditions.join('\n  AND '), params };
}

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------

/**
 * Count and page share the same filters and run in ONE read-only REPEATABLE READ
 * transaction (single client) so both see the same snapshot.
 */
export async function findPublicProducts(
  filters: ProductListQuery,
): Promise<{ rows: ProductSummaryRow[]; total: number }> {
  const { where, params } = buildFilters(filters);
  const limitParam = `$${params.length + 1}`;
  const offsetParam = `$${params.length + 2}`;

  const countSql = `SELECT count(*)::int AS total ${FROM_PRODUCTS} WHERE ${where}`;
  const pageSql = `
    SELECT ${SUMMARY_COLUMNS}
    ${FROM_PRODUCTS}
    ${SUMMARY_LATERALS}
    WHERE ${where}
    ORDER BY ${ORDER_BY[filters.sort]}
    LIMIT ${limitParam} OFFSET ${offsetParam}`;

  return transaction(
    async (client) => {
      const countResult = await client.query<{ total: number }>(countSql, params);
      const total = countResult.rows[0]?.total ?? 0;
      const offset = pageOffset(filters.page, filters.limit);
      if (total === 0 || offset >= total) return { rows: [], total };

      const pageResult = await client.query<ProductSummaryRow>(pageSql, [
        ...params,
        filters.limit,
        offset,
      ]);
      return { rows: pageResult.rows, total };
    },
    { isolation: 'REPEATABLE READ', readOnly: true },
  );
}

/** Single statement: product + active variants + ordered images (json_agg, no row explosion). */
const DETAIL_SQL = `
  SELECT ${SUMMARY_COLUMNS},
    (
      SELECT coalesce(json_agg(json_build_object(
               'id', v.id, 'sku', v.sku, 'size', v.size, 'color', v.color,
               'price_cents', v.price_cents, 'stock', v.stock, 'is_active', v.is_active)
             ORDER BY v.color NULLS FIRST,
                      CASE v.size WHEN 'XXS' THEN 0 WHEN 'XS' THEN 1 WHEN 'S' THEN 2
                                  WHEN 'M' THEN 3 WHEN 'L' THEN 4 WHEN 'XL' THEN 5
                                  WHEN 'XXL' THEN 6 END NULLS LAST,
                      v.size NULLS FIRST, v.id), '[]'::json)
      FROM product_variants v
      WHERE v.product_id = p.id AND v.is_active
    ) AS variants,
    (
      SELECT coalesce(json_agg(json_build_object(
               'id', i.id, 'url', i.url, 'alt', i.alt, 'position', i.position)
             ORDER BY i.position), '[]'::json)
      FROM product_images i
      WHERE i.product_id = p.id
    ) AS images
  ${FROM_PRODUCTS}
  ${SUMMARY_LATERALS}
  WHERE ${VISIBILITY} AND p.slug = $1`;

export async function findPublicProductBySlug(slug: string): Promise<ProductDetailRow | null> {
  const { rows } = await query<ProductDetailRow>(DETAIL_SQL, [slug]);
  return rows[0] ?? null;
}
