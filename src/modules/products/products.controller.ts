import type { Request, Response } from 'express';
import { parseOrThrow } from '../../shared/validation';
import { productListQuerySchema, productSlugParamsSchema } from './products.schemas';
import { getPublicProduct, listPublicProducts } from './products.service';

export async function listProducts(req: Request, res: Response): Promise<void> {
  const filters = parseOrThrow(productListQuerySchema, req.query);
  res.json(await listPublicProducts(filters));
}

export async function getProduct(req: Request, res: Response): Promise<void> {
  const { slug } = parseOrThrow(productSlugParamsSchema, req.params);
  res.json({ data: await getPublicProduct(slug) });
}
