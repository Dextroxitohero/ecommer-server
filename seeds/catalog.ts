/**
 * Deterministic synthetic fashion catalog. Same profile => same rows, IDs and timestamps.
 * All brands and products are fictitious; no personal data.
 */
import { createHash } from 'node:crypto';

export type SeedProfile = 'base' | 'extended';

export interface SeedCategory {
  id: string;
  name: string;
  slug: string;
  isActive: boolean;
}
export type SeedBrand = SeedCategory;

export interface SeedProduct {
  id: string;
  name: string;
  slug: string;
  description: string;
  categoryId: string;
  brandId: string | null;
  status: 'draft' | 'active' | 'archived';
  createdAt: string;
}

export interface SeedVariant {
  id: string;
  productId: string;
  sku: string;
  size: string | null;
  color: string | null;
  priceCents: number;
  stock: number;
  isActive: boolean;
  createdAt: string;
}

export interface SeedImage {
  id: string;
  productId: string;
  url: string;
  alt: string;
  position: number;
  createdAt: string;
}

export interface SeedDataset {
  categories: SeedCategory[];
  brands: SeedBrand[];
  products: SeedProduct[];
  variants: SeedVariant[];
  images: SeedImage[];
}

// ---------------------------------------------------------------------------
// Deterministic helpers
// ---------------------------------------------------------------------------

/** Name-based UUID (v5 layout over SHA-1) so IDs are stable across reloads. */
export function stableUuid(key: string): string {
  const hash = createHash('sha1').update(`ecommerce-seed:${key}`).digest();
  hash[6] = ((hash[6] ?? 0) & 0x0f) | 0x50;
  hash[8] = ((hash[8] ?? 0) & 0x3f) | 0x80;
  const hex = hash.subarray(0, 16).toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

/** mulberry32 PRNG: small, fast and reproducible. */
function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function pick<T>(rng: () => number, items: readonly T[]): T {
  const item = items[Math.floor(rng() * items.length)];
  if (item === undefined) throw new Error('pick() on empty list');
  return item;
}

function intBetween(rng: () => number, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

// ---------------------------------------------------------------------------
// Static reference data
// ---------------------------------------------------------------------------

interface CategoryTemplate {
  name: string;
  slug: string;
  code: string;
  isActive: boolean;
  types: string[];
  sizes: string[] | null;
  priceRange: [number, number]; // pesos
  material: string[];
}

const CATEGORY_TEMPLATES: CategoryTemplate[] = [
  {
    name: 'Footwear',
    slug: 'footwear',
    code: 'FTW',
    isActive: true,
    types: ['Sneakers', 'Boots', 'Sandals', 'Loafers', 'Running Shoes'],
    sizes: ['6', '7', '8', '9', '10', '11', '12'],
    priceRange: [799, 2499],
    material: ['leather', 'canvas', 'suede', 'breathable mesh'],
  },
  {
    name: 'Tops & T-shirts',
    slug: 'tops-and-t-shirts',
    code: 'TOP',
    isActive: true,
    types: ['T-shirt', 'Blouse', 'Polo', 'Tank Top'],
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    priceRange: [249, 899],
    material: ['organic cotton', 'linen', 'modal', 'pima cotton'],
  },
  {
    name: 'Pants',
    slug: 'pants',
    code: 'PNT',
    isActive: true,
    types: ['Jeans', 'Chinos', 'Joggers', 'Linen Pants'],
    sizes: ['28', '30', '32', '34', '36'],
    priceRange: [499, 1499],
    material: ['denim', 'gabardine', 'cotton', 'linen'],
  },
  {
    name: 'Dresses & Skirts',
    slug: 'dresses-and-skirts',
    code: 'DRS',
    isActive: true,
    types: ['Midi Dress', 'Maxi Dress', 'Shirt Dress', 'Pleated Skirt'],
    sizes: ['XS', 'S', 'M', 'L'],
    priceRange: [699, 1999],
    material: ['viscose', 'satin', 'cotton', 'crepe'],
  },
  {
    name: 'Jackets & Coats',
    slug: 'jackets-and-coats',
    code: 'JKT',
    isActive: true,
    types: ['Denim Jacket', 'Wool Coat', 'Windbreaker', 'Puffer Vest'],
    sizes: ['S', 'M', 'L', 'XL'],
    priceRange: [999, 3499],
    material: ['denim', 'wool', 'recycled nylon', 'corduroy'],
  },
  {
    name: 'Bags & Backpacks',
    slug: 'bags-and-backpacks',
    code: 'BAG',
    isActive: true,
    types: ['Backpack', 'Tote Bag', 'Crossbody Bag', 'Wallet'],
    sizes: null,
    priceRange: [399, 2499],
    material: ['leather', 'waxed canvas', 'nylon', 'vegan leather'],
  },
  {
    name: 'Accessories',
    slug: 'accessories',
    code: 'ACC',
    isActive: true,
    types: ['Cap', 'Belt', 'Sunglasses', 'Scarf'],
    sizes: null,
    priceRange: [199, 999],
    material: ['cotton', 'leather', 'acetate', 'merino wool'],
  },
  {
    // Inactive category: its products are never public (draft/archived only).
    name: 'Jewelry',
    slug: 'jewelry',
    code: 'JWL',
    isActive: false,
    types: ['Necklace', 'Earrings', 'Bracelet'],
    sizes: null,
    priceRange: [299, 1299],
    material: ['silver', 'steel', 'brass'],
  },
];

const BRAND_TEMPLATES: { name: string; isActive: boolean }[] = [
  { name: 'North Dawn', isActive: true },
  { name: 'Copper Lab', isActive: true },
  { name: 'Dune Studio', isActive: true },
  { name: 'Iron & Linen', isActive: true },
  { name: 'Kauri Wear', isActive: true },
  { name: 'Urban Tide', isActive: true },
  { name: 'Elm Workshop', isActive: true },
  { name: 'South Prism', isActive: true },
  { name: 'Highland Goods', isActive: true },
  { name: 'Vertex Nine', isActive: false },
];

const LINES = [
  'Aurora',
  'Breeze',
  'Summit',
  'Delta',
  'Eclipse',
  'Beacon',
  'Glacier',
  'Horizon',
  'Lumen',
  'Nebula',
  'Shore',
  'Sierra',
];

const COLORS: { name: string; code: string }[] = [
  { name: 'Black', code: 'BLK' },
  { name: 'White', code: 'WHT' },
  { name: 'Navy', code: 'NVY' },
  { name: 'Beige', code: 'BEI' },
  { name: 'Gray', code: 'GRY' },
  { name: 'Red', code: 'RED' },
  { name: 'Olive', code: 'OLV' },
  { name: 'Brown', code: 'BRN' },
  { name: 'Dusty Pink', code: 'PNK' },
  { name: 'Terracotta', code: 'TER' },
];

/** Images available per category (files must exist in the frontend, see image-manifest.json). */
export const IMAGES_PER_CATEGORY = 6;

export function categoryImageUrls(categorySlug: string): string[] {
  return Array.from(
    { length: IMAGES_PER_CATEGORY },
    (_, i) =>
      `/assets/catalog/${categorySlug}/${categorySlug}-${String(i + 1).padStart(2, '0')}.jpg`,
  );
}

export function allImageUrls(): string[] {
  return CATEGORY_TEMPLATES.flatMap((c) => categoryImageUrls(c.slug));
}

const PRODUCTS_PER_CATEGORY: Record<SeedProfile, number> = { base: 15, extended: 250 };
const BASE_TIME = Date.parse('2026-01-05T15:00:00.000Z');
const HOUR = 3_600_000;

// ---------------------------------------------------------------------------
// Builder
// ---------------------------------------------------------------------------

export function buildDataset(profile: SeedProfile = 'base'): SeedDataset {
  const rng = createRng(profile === 'base' ? 20261130 : 7331);

  const categories: SeedCategory[] = CATEGORY_TEMPLATES.map((c) => ({
    id: stableUuid(`category:${c.slug}`),
    name: c.name,
    slug: c.slug,
    isActive: c.isActive,
  }));

  const brands: SeedBrand[] = BRAND_TEMPLATES.map((b) => {
    const slug = slugify(b.name);
    return { id: stableUuid(`brand:${slug}`), name: b.name, slug, isActive: b.isActive };
  });

  const products: SeedProduct[] = [];
  const variants: SeedVariant[] = [];
  const images: SeedImage[] = [];
  const perCategory = PRODUCTS_PER_CATEGORY[profile];

  let globalIndex = 0;
  for (const [catIndex, template] of CATEGORY_TEMPLATES.entries()) {
    const category = categories[catIndex];
    if (!category) throw new Error('category index out of range');
    const pool = categoryImageUrls(template.slug);
    const combos = template.types.length * LINES.length;

    for (let i = 0; i < perCategory; i += 1) {
      globalIndex += 1;
      const type = template.types[i % template.types.length] ?? template.types[0];
      const line = LINES[Math.floor(i / template.types.length) % LINES.length];
      const round = Math.floor(i / combos);
      const name = `${line} ${type}${round > 0 ? ` ${round + 1}` : ''}`;
      const slug = slugify(`${name}-${template.code}`);
      const productId = stableUuid(`product:${slug}`);

      // ~1 in 12 products has no brand.
      const brand = rng() < 1 / 12 ? null : pick(rng, brands);

      // Status distribution with rules: active only if category and brand are active.
      let status: SeedProduct['status'] = 'active';
      const roll = rng();
      if (roll < 0.08) status = 'draft';
      else if (roll < 0.14) status = 'archived';
      if (!template.isActive || (brand && !brand.isActive)) {
        status = rng() < 0.5 ? 'draft' : 'archived';
      }

      const material = pick(rng, template.material);
      const description =
        `${type} from the ${line} line. Main material: ${material}. ` +
        `Versatile everyday design with careful finishes and a comfortable fit. ` +
        `Synthetic catalog product for demo purposes.`;

      const createdAt = new Date(BASE_TIME + globalIndex * 7 * HOUR).toISOString();
      products.push({
        id: productId,
        name,
        slug,
        description,
        categoryId: category.id,
        brandId: brand?.id ?? null,
        status,
        createdAt,
      });

      // ----- variants ------------------------------------------------------
      const [minPeso, maxPeso] = template.priceRange;
      // Prices end in 99.00 MXN, e.g. 1299.00 => 129900 cents.
      const basePeso = Math.round(intBetween(rng, minPeso, maxPeso) / 100) * 100 - 1;
      const basePrice = Math.max(basePeso, 99) * 100;
      const soldOut = rng() < 0.1; // whole product out of stock (still visible if active)

      const colorCount = template.code === 'ACC' && i % 7 === 3 ? 0 : intBetween(rng, 1, 2);
      const colorStart = intBetween(rng, 0, COLORS.length - 1);
      const chosenColors = Array.from(
        { length: colorCount },
        (_, k) => COLORS[(colorStart + k * 3) % COLORS.length],
      );

      let chosenSizes: (string | null)[] = [null];
      if (template.sizes) {
        const sizeCount = intBetween(rng, 2, 3);
        const start = intBetween(rng, 0, template.sizes.length - sizeCount);
        chosenSizes = template.sizes.slice(start, start + sizeCount);
      } else if (colorCount > 0) {
        // Unsized categories get one extra color to keep variant counts comparable.
        chosenColors.push(COLORS[(colorStart + 5) % COLORS.length]);
      }

      const colorList = chosenColors.length > 0 ? chosenColors : [undefined];
      let variantIndex = 0;
      for (const [colorIndex, color] of colorList.entries()) {
        // Some colors carry a small premium.
        const colorPremium = colorIndex === 1 && rng() < 0.4 ? 10000 : 0;
        for (const size of chosenSizes) {
          const skuParts = [template.code, String(globalIndex).padStart(4, '0')];
          if (color) skuParts.push(color.code);
          if (size) skuParts.push(size);
          if (!color && !size) skuParts.push('UNI');

          // First variant always active; ~6% of the rest inactive.
          const isActive = variantIndex === 0 || rng() >= 0.06;
          const stock = soldOut ? 0 : rng() < 0.15 ? 0 : intBetween(rng, 1, 40);

          variants.push({
            id: stableUuid(`variant:${skuParts.join('-')}`),
            productId,
            sku: skuParts.join('-'),
            size,
            color: color?.name ?? null,
            priceCents: basePrice + colorPremium,
            stock,
            isActive,
            createdAt,
          });
          variantIndex += 1;
        }
      }

      // ----- images --------------------------------------------------------
      // ~1 in 25 products has no images (thumbnailUrl null in the API).
      if (globalIndex % 25 !== 0) {
        const imageCount = intBetween(rng, 2, 4);
        for (let position = 0; position < imageCount; position += 1) {
          const url = pool[(i + position) % pool.length];
          if (!url) throw new Error('image pool empty');
          images.push({
            id: stableUuid(`image:${slug}:${position}`),
            productId,
            url,
            alt: `${name} - view ${position + 1}`,
            position,
            createdAt,
          });
        }
      }
    }
  }

  return { categories, brands, products, variants, images };
}
