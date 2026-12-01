import { Router } from 'express';
import { getProduct, listProducts } from './products.controller';

/** Read-only: there are no product write endpoints in v1. */
export const productsRouter = Router();

productsRouter.get('/', listProducts);
productsRouter.get('/:slug', getProduct);
