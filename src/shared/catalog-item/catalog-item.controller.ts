import type { Request, Response } from 'express';
import { parseOrThrow } from '../validation';
import { catalogItemCreateSchema } from './catalog-item.schemas';
import type { CatalogItemService } from './catalog-item.service';

export function createCatalogItemController(service: CatalogItemService) {
  return {
    async listPublic(_req: Request, res: Response): Promise<void> {
      res.json({ data: await service.listPublic() });
    },
    async listAll(_req: Request, res: Response): Promise<void> {
      res.json({ data: await service.listAll() });
    },
    async create(req: Request, res: Response): Promise<void> {
      const input = parseOrThrow(catalogItemCreateSchema, req.body);
      res.status(201).json({ data: await service.create(input) });
    },
  };
}
