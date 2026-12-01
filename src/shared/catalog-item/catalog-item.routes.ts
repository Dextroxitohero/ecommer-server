import { Router } from 'express';
import { jsonParser, requireJsonContentType } from '../../middleware/json-body';
import { createCatalogItemController } from './catalog-item.controller';
import { createCatalogItemRepository, type CatalogItemTable } from './catalog-item.repository';
import { createCatalogItemService } from './catalog-item.service';

export interface CatalogItemRouters {
  /** Mounted at /api/v1/<resource>: active items only. */
  publicRouter: Router;
  /** Mounted at /api/v1/admin/<resource> behind the admin guard: list all + create. */
  adminRouter: Router;
}

export function createCatalogItemRouters(table: CatalogItemTable): CatalogItemRouters {
  const controller = createCatalogItemController(
    createCatalogItemService(createCatalogItemRepository(table)),
  );

  const publicRouter = Router();
  publicRouter.get('/', controller.listPublic);

  const adminRouter = Router();
  adminRouter.get('/', controller.listAll);
  adminRouter.post('/', requireJsonContentType, jsonParser, controller.create);

  return { publicRouter, adminRouter };
}
