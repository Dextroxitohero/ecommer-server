import { createCatalogItemRouters } from '../../shared/catalog-item/catalog-item.routes';

export const { publicRouter: brandsRouter, adminRouter: adminBrandsRouter } =
  createCatalogItemRouters('brands');
