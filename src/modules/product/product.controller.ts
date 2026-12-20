import type { Request, Response } from 'express';
import { ObjectId } from 'mongodb';
import productService, { type ProductQuery, type ProductSort } from './product.service.ts';

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 12;
const MAX_LIMIT = 48;
const SORT_VALUES: readonly string[] = ['newest', 'price_asc', 'price_desc', 'name_asc'];

function parsePositiveInt(value: unknown, fallback: number, max?: number): number {
  const parsed = typeof value === 'string' ? Number(value) : NaN;
  if (!Number.isInteger(parsed) || parsed < 1) {
    return fallback;
  }
  return max === undefined ? parsed : Math.min(parsed, max);
}

function parseString(value: unknown): string | undefined {
  if (typeof value !== 'string' || value.trim() === '') {
    return undefined;
  }
  return value.trim();
}

function parsePrice(value: unknown): number | undefined {
  const text = parseString(value);
  if (text === undefined) {
    return undefined;
  }
  const parsed = Number(text);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
}

function parseCategory(value: unknown): ObjectId | undefined {
  const text = parseString(value);
  return text !== undefined && ObjectId.isValid(text) ? new ObjectId(text) : undefined;
}

function parseSort(value: unknown): ProductSort {
  return typeof value === 'string' && SORT_VALUES.includes(value)
    ? (value as ProductSort)
    : 'newest';
}

function parseQuery(req: Request): ProductQuery {
  return {
    page: parsePositiveInt(req.query.page, DEFAULT_PAGE),
    limit: parsePositiveInt(req.query.limit, DEFAULT_LIMIT, MAX_LIMIT),
    sort: parseSort(req.query.sort),
    search: parseString(req.query.search),
    category: parseCategory(req.query.category),
    minPrice: parsePrice(req.query.minPrice),
    maxPrice: parsePrice(req.query.maxPrice),
    inStock: req.query.inStock === 'true',
  };
}

async function getProducts(req: Request, res: Response): Promise<void> {
  const query = parseQuery(req);
  const { items, total, totalPages } = await productService.listProducts(query);
  const { page, limit } = query;

  res.json({ success: true, items, page, limit, total, totalPages });
}

async function getFeatured(_req: Request, res: Response): Promise<void> {
  const items = await productService.getFeatured();
  res.json({ success: true, items });
}

async function getOffers(_req: Request, res: Response): Promise<void> {
  const items = await productService.getOffers();
  res.json({ success: true, items });
}

async function getProductById(req: Request, res: Response): Promise<void> {
  const rawId = req.params.id;
  const id = typeof rawId === 'string' ? rawId : rawId[0];
  const product = await productService.getProductById(id);
  res.json({ success: true, product });
}

export default { getProducts, getFeatured, getOffers, getProductById };
