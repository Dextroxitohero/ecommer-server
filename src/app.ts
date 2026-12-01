import cors from 'cors';
import express, { Router, type Express } from 'express';
import helmet from 'helmet';
import { env } from './config/env';
import { adminGuard } from './middleware/admin-guard';
import { errorHandler, notFoundHandler } from './middleware/error-handler';
import { requestId, requestLogger } from './middleware/request-context';
import { adminBrandsRouter, brandsRouter } from './modules/brands/brands.routes';
import { adminCategoriesRouter, categoriesRouter } from './modules/categories/categories.routes';
import { healthRouter } from './modules/health/health.routes';
import { productsRouter } from './modules/products/products.routes';

export function createApp(): Express {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', false);

  app.use(requestId);
  app.use(requestLogger);
  app.use(helmet());
  // CORS restricts which browser origin may read responses; it is NOT authorization.
  app.use(
    cors({
      origin: env.CORS_ORIGIN,
      methods: ['GET', 'POST'],
      allowedHeaders: ['Content-Type', 'X-Request-Id'],
      exposedHeaders: ['X-Request-Id'],
      maxAge: 600,
    }),
  );

  app.use('/health', healthRouter);

  const v1 = Router();
  v1.use('/categories', categoriesRouter);
  v1.use('/brands', brandsRouter);
  v1.use('/products', productsRouter);

  const admin = Router();
  admin.use(adminGuard);
  admin.use('/categories', adminCategoriesRouter);
  admin.use('/brands', adminBrandsRouter);
  v1.use('/admin', admin);

  app.use('/api/v1', v1);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
