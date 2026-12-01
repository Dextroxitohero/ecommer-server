-- 001_initial_schema.sql
-- Catalog baseline schema. Runs inside a single transaction (see scripts/migrate.ts).

-- Keeps updated_at current on every UPDATE (single consistent strategy: triggers).
CREATE FUNCTION set_updated_at() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- categories
-- ---------------------------------------------------------------------------
CREATE TABLE categories (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text        NOT NULL,
  slug        text        NOT NULL,
  is_active   boolean     NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT categories_slug_key UNIQUE (slug),
  CONSTRAINT categories_name_check CHECK (char_length(name) BETWEEN 2 AND 120 AND name = btrim(name)),
  CONSTRAINT categories_slug_check CHECK (
    char_length(slug) BETWEEN 2 AND 120 AND slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
  )
);

CREATE TRIGGER categories_set_updated_at BEFORE UPDATE ON categories
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------
-- brands
-- ---------------------------------------------------------------------------
CREATE TABLE brands (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text        NOT NULL,
  slug        text        NOT NULL,
  is_active   boolean     NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT brands_slug_key UNIQUE (slug),
  CONSTRAINT brands_name_check CHECK (char_length(name) BETWEEN 2 AND 120 AND name = btrim(name)),
  CONSTRAINT brands_slug_check CHECK (
    char_length(slug) BETWEEN 2 AND 120 AND slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
  )
);

CREATE TRIGGER brands_set_updated_at BEFORE UPDATE ON brands
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------
-- products
-- ---------------------------------------------------------------------------
CREATE TABLE products (
  id           uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  name         text        NOT NULL,
  slug         text        NOT NULL,
  description  text        NOT NULL DEFAULT '',
  category_id  uuid        NOT NULL REFERENCES categories (id) ON DELETE RESTRICT,
  brand_id     uuid        NULL     REFERENCES brands (id) ON DELETE RESTRICT,
  status       text        NOT NULL DEFAULT 'draft',
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT products_slug_key UNIQUE (slug),
  CONSTRAINT products_status_check CHECK (status IN ('draft', 'active', 'archived')),
  CONSTRAINT products_name_check CHECK (char_length(name) BETWEEN 2 AND 120 AND name = btrim(name)),
  CONSTRAINT products_slug_check CHECK (
    char_length(slug) BETWEEN 2 AND 120 AND slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
  ),
  CONSTRAINT products_description_check CHECK (char_length(description) <= 2000)
);

CREATE INDEX products_category_id_idx ON products (category_id);
CREATE INDEX products_brand_id_idx ON products (brand_id);
CREATE INDEX products_status_created_at_id_idx ON products (status, created_at DESC, id);

CREATE TRIGGER products_set_updated_at BEFORE UPDATE ON products
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------
-- product_variants
-- ---------------------------------------------------------------------------
CREATE TABLE product_variants (
  id           uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id   uuid        NOT NULL REFERENCES products (id) ON DELETE RESTRICT,
  sku          text        NOT NULL,
  size         text        NULL,
  color        text        NULL,
  price_cents  integer     NOT NULL,
  stock        integer     NOT NULL DEFAULT 0,
  is_active    boolean     NOT NULL DEFAULT true,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT product_variants_sku_key UNIQUE (sku),
  CONSTRAINT product_variants_sku_check CHECK (sku ~ '^[A-Z0-9][A-Z0-9_-]{1,63}$'),
  -- size/color: NULL or 1-50 chars, no empty strings, whitespace already normalized.
  CONSTRAINT product_variants_size_check CHECK (
    size IS NULL OR (
      char_length(size) BETWEEN 1 AND 50
      AND size = btrim(regexp_replace(size, '\s+', ' ', 'g'))
    )
  ),
  CONSTRAINT product_variants_color_check CHECK (
    color IS NULL OR (
      char_length(color) BETWEEN 1 AND 50
      AND color = btrim(regexp_replace(color, '\s+', ' ', 'g'))
    )
  ),
  CONSTRAINT product_variants_price_cents_check CHECK (price_cents BETWEEN 0 AND 100000000),
  CONSTRAINT product_variants_stock_check CHECK (stock BETWEEN 0 AND 1000000)
);

-- One size/color combination per product, treating NULLs as equal.
-- Safe because empty strings are rejected by the checks above.
CREATE UNIQUE INDEX product_variants_product_size_color_key
  ON product_variants (product_id, COALESCE(size, ''), COALESCE(color, ''));

CREATE INDEX product_variants_product_id_is_active_idx ON product_variants (product_id, is_active);

CREATE TRIGGER product_variants_set_updated_at BEFORE UPDATE ON product_variants
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------
-- product_images
-- ---------------------------------------------------------------------------
CREATE TABLE product_images (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id  uuid        NOT NULL REFERENCES products (id) ON DELETE RESTRICT,
  url         text        NOT NULL,
  alt         text        NOT NULL,
  position    integer     NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT product_images_product_id_position_key UNIQUE (product_id, position),
  CONSTRAINT product_images_position_check CHECK (position BETWEEN 0 AND 19),
  CONSTRAINT product_images_url_check CHECK (
    url ~ '^/assets/catalog/[A-Za-z0-9._/-]+$' AND position('..' IN url) = 0
  ),
  CONSTRAINT product_images_alt_check CHECK (char_length(alt) <= 200)
);

CREATE TRIGGER product_images_set_updated_at BEFORE UPDATE ON product_images
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
