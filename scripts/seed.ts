/**
 * Reloads the synthetic catalog. Development only.
 *
 * Procedure: in ONE transaction, TRUNCATE the five catalog tables, insert the
 * deterministic dataset and validate catalog invariants. Any failure rolls back
 * everything, so the previous data stays intact. Running it again yields the same
 * rows and IDs (idempotent result). Categories/brands created via the admin API are
 * removed by a reload.
 *
 * Usage: npm run db:seed                       (base profile, ~120 products)
 *        npm run db:seed -- --profile=extended (2000 products, replaces the base data)
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { Client } from 'pg';
import { env } from '../src/config/env';
import { transaction } from '../src/db/executor';
import { buildDataset, type SeedDataset, type SeedProfile } from '../seeds/catalog';

function parseProfile(argv: string[]): SeedProfile {
  const arg = argv.find((a) => a.startsWith('--profile='));
  const value = arg?.split('=')[1] ?? 'base';
  if (value !== 'base' && value !== 'extended') {
    throw new Error(`Unknown seed profile "${value}". Use "base" or "extended".`);
  }
  return value;
}

/** Ensures every referenced image is in the manifest agreed with the frontend. */
function checkImageManifest(dataset: SeedDataset): void {
  const manifestPath = path.resolve(__dirname, '..', 'seeds', 'image-manifest.json');
  const manifest = new Set<string>(
    (JSON.parse(readFileSync(manifestPath, 'utf8')) as { images: string[] }).images,
  );
  const missing = [...new Set(dataset.images.map((i) => i.url))].filter((u) => !manifest.has(u));
  if (missing.length > 0) {
    throw new Error(
      `Seed references images missing from image-manifest.json: ${missing.join(', ')}`,
    );
  }
}

async function insertDataset(client: Client, d: SeedDataset): Promise<void> {
  await client.query(
    'TRUNCATE product_images, product_variants, products, brands, categories RESTRICT',
  );

  // Bulk inserts via unnest(): one parameterized statement per table.
  await client.query(
    `INSERT INTO categories (id, name, slug, is_active)
     SELECT * FROM unnest($1::uuid[], $2::text[], $3::text[], $4::boolean[])`,
    [
      d.categories.map((c) => c.id),
      d.categories.map((c) => c.name),
      d.categories.map((c) => c.slug),
      d.categories.map((c) => c.isActive),
    ],
  );

  await client.query(
    `INSERT INTO brands (id, name, slug, is_active)
     SELECT * FROM unnest($1::uuid[], $2::text[], $3::text[], $4::boolean[])`,
    [
      d.brands.map((b) => b.id),
      d.brands.map((b) => b.name),
      d.brands.map((b) => b.slug),
      d.brands.map((b) => b.isActive),
    ],
  );

  await client.query(
    `INSERT INTO products
       (id, name, slug, description, category_id, brand_id, status, created_at, updated_at)
     SELECT id, name, slug, description, category_id, brand_id, status, created_at, created_at
     FROM unnest($1::uuid[], $2::text[], $3::text[], $4::text[], $5::uuid[], $6::uuid[],
                 $7::text[], $8::timestamptz[])
       AS t(id, name, slug, description, category_id, brand_id, status, created_at)`,
    [
      d.products.map((p) => p.id),
      d.products.map((p) => p.name),
      d.products.map((p) => p.slug),
      d.products.map((p) => p.description),
      d.products.map((p) => p.categoryId),
      d.products.map((p) => p.brandId),
      d.products.map((p) => p.status),
      d.products.map((p) => p.createdAt),
    ],
  );

  await client.query(
    `INSERT INTO product_variants
       (id, product_id, sku, size, color, price_cents, stock, is_active, created_at, updated_at)
     SELECT id, product_id, sku, size, color, price_cents, stock, is_active, created_at, created_at
     FROM unnest($1::uuid[], $2::uuid[], $3::text[], $4::text[], $5::text[], $6::int[],
                 $7::int[], $8::boolean[], $9::timestamptz[])
       AS t(id, product_id, sku, size, color, price_cents, stock, is_active, created_at)`,
    [
      d.variants.map((v) => v.id),
      d.variants.map((v) => v.productId),
      d.variants.map((v) => v.sku),
      d.variants.map((v) => v.size),
      d.variants.map((v) => v.color),
      d.variants.map((v) => v.priceCents),
      d.variants.map((v) => v.stock),
      d.variants.map((v) => v.isActive),
      d.variants.map((v) => v.createdAt),
    ],
  );

  await client.query(
    `INSERT INTO product_images (id, product_id, url, alt, position, created_at, updated_at)
     SELECT id, product_id, url, alt, position, created_at, created_at
     FROM unnest($1::uuid[], $2::uuid[], $3::text[], $4::text[], $5::int[], $6::timestamptz[])
       AS t(id, product_id, url, alt, position, created_at)`,
    [
      d.images.map((i) => i.id),
      d.images.map((i) => i.productId),
      d.images.map((i) => i.url),
      d.images.map((i) => i.alt),
      d.images.map((i) => i.position),
      d.images.map((i) => i.createdAt),
    ],
  );
}

/** Business invariants not expressible as simple CHECKs; any violation aborts the seed. */
const INVARIANT_CHECKS: { name: string; sql: string }[] = [
  {
    name: 'active product with inactive category',
    sql: `SELECT count(*)::int AS n FROM products p JOIN categories c ON c.id = p.category_id
          WHERE p.status = 'active' AND NOT c.is_active`,
  },
  {
    name: 'active product with inactive brand',
    sql: `SELECT count(*)::int AS n FROM products p JOIN brands b ON b.id = p.brand_id
          WHERE p.status = 'active' AND NOT b.is_active`,
  },
  {
    name: 'active product without active variants',
    sql: `SELECT count(*)::int AS n FROM products p
          WHERE p.status = 'active' AND NOT EXISTS (
            SELECT 1 FROM product_variants v WHERE v.product_id = p.id AND v.is_active)`,
  },
  {
    name: 'product with more than 50 variants',
    sql: `SELECT count(*)::int AS n FROM (
            SELECT product_id FROM product_variants GROUP BY product_id HAVING count(*) > 50) x`,
  },
  {
    name: 'product with more than 20 images',
    sql: `SELECT count(*)::int AS n FROM (
            SELECT product_id FROM product_images GROUP BY product_id HAVING count(*) > 20) x`,
  },
];

async function validateInvariants(client: Client): Promise<void> {
  for (const check of INVARIANT_CHECKS) {
    const { rows } = await client.query<{ n: number }>(check.sql);
    const n = rows[0]?.n ?? 0;
    if (n > 0) throw new Error(`Seed invariant violated: ${check.name} (${n} rows)`);
  }
}

async function main(): Promise<void> {
  if (env.NODE_ENV !== 'development') {
    throw new Error('db:seed only runs with NODE_ENV=development.');
  }

  const profile = parseProfile(process.argv.slice(2));
  const dataset = buildDataset(profile);
  checkImageManifest(dataset);

  await transaction(async (client) => {
    await insertDataset(client, dataset);
    await validateInvariants(client);
  });

  const publicCount = dataset.products.filter((p) => p.status === 'active').length;
  console.log(
    `Seed "${profile}" loaded: ${dataset.categories.length} categories, ${dataset.brands.length} brands, ` +
      `${dataset.products.length} products (${publicCount} active), ` +
      `${dataset.variants.length} variants, ${dataset.images.length} images.`,
  );
}

main().catch((err: unknown) => {
  const { code, message } = err as { code?: string; message?: string };
  console.error(`Seed failed${code ? ` [${code}]` : ''}: ${message ?? 'unknown error'}`);
  process.exitCode = 1;
});
