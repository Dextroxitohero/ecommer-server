import { AppError } from '../../shared/errors';
import { buildPageMeta } from '../../shared/pagination';
import type { Page, ProductDetail, ProductSummary } from '../../shared/types';
import {
  findPublicProductBySlug,
  findPublicProducts,
  type ProductDetailRow,
  type ProductSummaryRow,
} from './products.repository';
import type { ProductListQuery } from './products.schemas';

function toProductSummary(row: ProductSummaryRow): ProductSummary {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    category: {
      id: row.category_id,
      name: row.category_name,
      slug: row.category_slug,
      isActive: row.category_is_active,
    },
    brand:
      row.brand_id !== null
        ? {
            id: row.brand_id,
            name: row.brand_name ?? '',
            slug: row.brand_slug ?? '',
            isActive: row.brand_is_active ?? false,
          }
        : null,
    thumbnailUrl: row.thumbnail_url,
    minPriceCents: row.min_price_cents,
    maxPriceCents: row.max_price_cents,
    inStock: row.in_stock,
    status: row.status,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

function toProductDetail(row: ProductDetailRow): ProductDetail {
  return {
    ...toProductSummary(row),
    variants: row.variants.map((v) => ({
      id: v.id,
      sku: v.sku,
      size: v.size,
      color: v.color,
      priceCents: v.price_cents,
      stock: v.stock,
      isActive: v.is_active,
    })),
    images: row.images.map((i) => ({ id: i.id, url: i.url, alt: i.alt, position: i.position })),
  };
}

export async function listPublicProducts(filters: ProductListQuery): Promise<Page<ProductSummary>> {
  const { rows, total } = await findPublicProducts(filters);
  return {
    data: rows.map(toProductSummary),
    meta: buildPageMeta(filters.page, filters.limit, total),
  };
}

export async function getPublicProduct(slug: string): Promise<ProductDetail> {
  const row = await findPublicProductBySlug(slug);
  // Same 404 for nonexistent and non-public products: never reveal unpublished data.
  if (!row) throw AppError.notFound('Product not found');
  return toProductDetail(row);
}
