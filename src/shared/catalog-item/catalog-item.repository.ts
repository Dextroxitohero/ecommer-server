import { query } from '../../db/executor';
import type { CatalogItemCreate } from '../types';

/** Whitelisted tables; never interpolate user input into SQL identifiers. */
export type CatalogItemTable = 'categories' | 'brands';

export interface CatalogItemRow {
  id: string;
  name: string;
  slug: string;
  is_active: boolean;
}

export interface CatalogItemRepository {
  listActive(): Promise<CatalogItemRow[]>;
  listAll(): Promise<CatalogItemRow[]>;
  create(input: CatalogItemCreate): Promise<CatalogItemRow>;
}

export function createCatalogItemRepository(table: CatalogItemTable): CatalogItemRepository {
  // Constant SQL per table, built once from the whitelist above.
  const sql = {
    listActive: `SELECT id, name, slug, is_active FROM ${table}
                 WHERE is_active ORDER BY name, id`,
    listAll: `SELECT id, name, slug, is_active FROM ${table} ORDER BY name, id`,
    insert: `INSERT INTO ${table} (name, slug, is_active) VALUES ($1, $2, $3)
             RETURNING id, name, slug, is_active`,
  };

  return {
    async listActive() {
      return (await query<CatalogItemRow>(sql.listActive)).rows;
    },
    async listAll() {
      return (await query<CatalogItemRow>(sql.listAll)).rows;
    },
    async create(input) {
      const { rows } = await query<CatalogItemRow>(sql.insert, [
        input.name,
        input.slug,
        input.isActive,
      ]);
      const row = rows[0];
      if (!row) throw new Error('INSERT ... RETURNING returned no row');
      return row;
    },
  };
}
