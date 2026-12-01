// Public REST contract v1. Keep identical to the frontend types.

export type ProductStatus = 'draft' | 'active' | 'archived';

export type Category = { id: string; name: string; slug: string; isActive: boolean };

export type Brand = { id: string; name: string; slug: string; isActive: boolean };

export type Variant = {
  id: string;
  sku: string;
  size: string | null;
  color: string | null;
  priceCents: number;
  stock: number;
  isActive: boolean;
};

export type ProductImage = { id: string; url: string; alt: string; position: number };

export type ProductSummary = {
  id: string;
  name: string;
  slug: string;
  description: string;
  category: Category;
  brand: Brand | null;
  thumbnailUrl: string | null;
  minPriceCents: number | null;
  maxPriceCents: number | null;
  inStock: boolean;
  status: ProductStatus;
  createdAt: string;
  updatedAt: string;
};

export type ProductDetail = ProductSummary & { variants: Variant[]; images: ProductImage[] };

export type PageMeta = { page: number; limit: number; total: number; totalPages: number };

export type Page<T> = { data: T[]; meta: PageMeta };

export type Result<T> = { data: T };

export type ApiError = {
  error: { code: string; message: string; details?: { field: string; message: string }[] };
};

export type CatalogItemCreate = { name: string; slug: string; isActive: boolean };
