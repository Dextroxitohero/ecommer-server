import { AppError, isUniqueViolation } from '../errors';
import type { Brand, CatalogItemCreate, Category } from '../types';
import type { CatalogItemRepository, CatalogItemRow } from './catalog-item.repository';

type CatalogItem = Category | Brand;

export function toCatalogItem(row: CatalogItemRow): CatalogItem {
  return { id: row.id, name: row.name, slug: row.slug, isActive: row.is_active };
}

export interface CatalogItemService {
  listPublic(): Promise<CatalogItem[]>;
  listAll(): Promise<CatalogItem[]>;
  create(input: CatalogItemCreate): Promise<CatalogItem>;
}

export function createCatalogItemService(repo: CatalogItemRepository): CatalogItemService {
  return {
    async listPublic() {
      return (await repo.listActive()).map(toCatalogItem);
    },
    async listAll() {
      return (await repo.listAll()).map(toCatalogItem);
    },
    async create(input) {
      try {
        return toCatalogItem(await repo.create(input));
      } catch (err) {
        // The UNIQUE constraint is the source of truth, also under concurrent requests.
        if (isUniqueViolation(err)) {
          throw AppError.conflict('Slug already exists', [
            { field: 'slug', message: 'Slug already exists' },
          ]);
        }
        throw err;
      }
    },
  };
}
