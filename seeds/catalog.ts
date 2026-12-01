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
    name: 'Calzado',
    slug: 'calzado',
    code: 'CAL',
    isActive: true,
    types: ['Tenis', 'Botas', 'Sandalias', 'Mocasines', 'Tenis de correr'],
    sizes: ['23', '24', '25', '26', '27', '28', '29'],
    priceRange: [799, 2499],
    material: ['piel', 'lona', 'gamuza', 'malla transpirable'],
  },
  {
    name: 'Camisetas y tops',
    slug: 'camisetas-y-tops',
    code: 'CAM',
    isActive: true,
    types: ['Camiseta', 'Blusa', 'Polo', 'Top'],
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    priceRange: [249, 899],
    material: ['algodón orgánico', 'lino', 'modal', 'algodón pima'],
  },
  {
    name: 'Pantalones',
    slug: 'pantalones',
    code: 'PAN',
    isActive: true,
    types: ['Jeans', 'Pantalón chino', 'Jogger', 'Pantalón de lino'],
    sizes: ['28', '30', '32', '34', '36'],
    priceRange: [499, 1499],
    material: ['mezclilla', 'gabardina', 'algodón', 'lino'],
  },
  {
    name: 'Vestidos y faldas',
    slug: 'vestidos-y-faldas',
    code: 'VES',
    isActive: true,
    types: ['Vestido midi', 'Vestido largo', 'Vestido camisero', 'Falda plisada'],
    sizes: ['XS', 'S', 'M', 'L'],
    priceRange: [699, 1999],
    material: ['viscosa', 'satén', 'algodón', 'crepé'],
  },
  {
    name: 'Chamarras y abrigos',
    slug: 'chamarras-y-abrigos',
    code: 'CHA',
    isActive: true,
    types: ['Chamarra de mezclilla', 'Abrigo de lana', 'Rompevientos', 'Chaleco acolchado'],
    sizes: ['S', 'M', 'L', 'XL'],
    priceRange: [999, 3499],
    material: ['mezclilla', 'lana', 'nylon reciclado', 'pana'],
  },
  {
    name: 'Bolsos y mochilas',
    slug: 'bolsos-y-mochilas',
    code: 'BOL',
    isActive: true,
    types: ['Mochila', 'Bolso tote', 'Bandolera', 'Cartera'],
    sizes: null,
    priceRange: [399, 2499],
    material: ['piel', 'lona encerada', 'nylon', 'piel vegana'],
  },
  {
    name: 'Accesorios',
    slug: 'accesorios',
    code: 'ACC',
    isActive: true,
    types: ['Gorra', 'Cinturón', 'Lentes de sol', 'Bufanda'],
    sizes: null,
    priceRange: [199, 999],
    material: ['algodón', 'piel', 'acetato', 'lana merino'],
  },
  {
    // Inactive category: its products are never public (draft/archived only).
    name: 'Joyería',
    slug: 'joyeria',
    code: 'JOY',
    isActive: false,
    types: ['Collar', 'Aretes', 'Pulsera'],
    sizes: null,
    priceRange: [299, 1299],
    material: ['plata', 'acero', 'latón'],
  },
];

const BRAND_TEMPLATES: { name: string; isActive: boolean }[] = [
  { name: 'Alba Norte', isActive: true },
  { name: 'Cobre Lab', isActive: true },
  { name: 'Duna Studio', isActive: true },
  { name: 'Ferro & Lino', isActive: true },
  { name: 'Kauri Wear', isActive: true },
  { name: 'Marea Urbana', isActive: true },
  { name: 'Olmo Taller', isActive: true },
  { name: 'Prisma Sur', isActive: true },
  { name: 'Tierra Alta', isActive: true },
  { name: 'Vértice Nueve', isActive: false },
];

const LINES = [
  'Aurora',
  'Brisa',
  'Cumbre',
  'Delta',
  'Eclipse',
  'Faro',
  'Glaciar',
  'Horizonte',
  'Lumen',
  'Nébula',
  'Orilla',
  'Sierra',
];

const COLORS: { name: string; code: string }[] = [
  { name: 'Negro', code: 'NEG' },
  { name: 'Blanco', code: 'BLA' },
  { name: 'Azul marino', code: 'AZM' },
  { name: 'Beige', code: 'BEI' },
  { name: 'Gris', code: 'GRI' },
  { name: 'Rojo', code: 'ROJ' },
  { name: 'Verde olivo', code: 'VOL' },
  { name: 'Café', code: 'CAF' },
  { name: 'Rosa palo', code: 'ROS' },
  { name: 'Terracota', code: 'TER' },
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
      const name = `${type} ${line}${round > 0 ? ` ${round + 1}` : ''}`;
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
        `${type} de la línea ${line}. Material principal: ${material}. ` +
        `Diseño versátil para uso diario, con acabados cuidados y ajuste cómodo. ` +
        `Producto de catálogo sintético para demostración.`;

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
            alt: `${name} — vista ${position + 1}`,
            position,
            createdAt,
          });
        }
      }
    }
  }

  return { categories, brands, products, variants, images };
}
