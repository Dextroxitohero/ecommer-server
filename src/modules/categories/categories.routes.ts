import { createCatalogItemRouters } from '../../shared/catalog-item/catalog-item.routes';

export const { publicRouter: categoriesRouter, adminRouter: adminCategoriesRouter } =
  createCatalogItemRouters('categories');
