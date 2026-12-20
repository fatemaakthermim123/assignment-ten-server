import type { Request, Response } from 'express';
import { ObjectId } from 'mongodb';
import { HttpError } from '../../lib/httpError.ts';
import '../../types/express-user.ts';
import managerProductService, {
  type CreateManagerProductInput,
  type UpdateManagerProductInput,
} from './manager-product.service.ts';

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 48;
const DEFAULT_LOW_STOCK_THRESHOLD = 5;

function parsePositiveInt(value: unknown, fallback: number, max?: number): number {
  const parsed = typeof value === 'string' ? Number(value) : NaN;
  if (!Number.isInteger(parsed) || parsed < 1) {
    return fallback;
  }
  return max === undefined ? parsed : Math.min(parsed, max);
}

function parseSearch(value: unknown): string | undefined {
  if (typeof value !== 'string' || value.trim() === '') {
    return undefined;
  }
  return value.trim();
}

async function listStoreProducts(req: Request, res: Response): Promise<void> {
  const page = parsePositiveInt(req.query.page, DEFAULT_PAGE);
  const limit = parsePositiveInt(req.query.limit, DEFAULT_LIMIT, MAX_LIMIT);
  const search = parseSearch(req.query.search);
  const storeId = req.user?.storeId ?? null;

  const { items, total, totalPages } = await managerProductService.listStoreProducts(
    storeId,
    { page, limit, search },
  );

  res.json({ success: true, items, page, limit, total, totalPages });
}

function parseBody(body: unknown): Record<string, unknown> {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new HttpError(400, 'Invalid request body');
  }
  return body as Record<string, unknown>;
}

function parseString(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new HttpError(400, `${field} is required`);
  }
  return value.trim();
}

function parseNonNegativeNumber(value: unknown, field: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new HttpError(400, `${field} must be a number greater than or equal to 0`);
  }
  return value;
}

function parseWholeNumber(value: unknown, field: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    throw new HttpError(400, `${field} must be a whole number greater than or equal to 0`);
  }
  return value;
}

function parseCreateInput(body: unknown): CreateManagerProductInput {
  const source = parseBody(body);

  const name = parseString(source['name'], 'name');
  const description = parseString(source['description'], 'description');
  const image = parseString(source['image'], 'image');
  const unit = parseString(source['unit'], 'unit');
  const categoryIdText = parseString(source['categoryId'], 'categoryId');
  if (!ObjectId.isValid(categoryIdText)) {
    throw new HttpError(400, 'Invalid categoryId');
  }

  const price = parseNonNegativeNumber(source['price'], 'price');
  const stock = parseWholeNumber(source['stock'], 'stock');

  let discountPrice: number | null = null;
  const rawDiscountPrice = source['discountPrice'];
  if (rawDiscountPrice !== undefined && rawDiscountPrice !== null) {
    discountPrice = parseNonNegativeNumber(rawDiscountPrice, 'discountPrice');
    if (discountPrice >= price) {
      throw new HttpError(400, 'discountPrice must be less than price');
    }
  }

  const rawThreshold = source['lowStockThreshold'];
  const lowStockThreshold =
    rawThreshold === undefined || rawThreshold === null
      ? DEFAULT_LOW_STOCK_THRESHOLD
      : parseWholeNumber(rawThreshold, 'lowStockThreshold');

  return {
    name,
    description,
    image,
    categoryId: new ObjectId(categoryIdText),
    price,
    discountPrice,
    unit,
    stock,
    lowStockThreshold,
  };
}

async function createProduct(req: Request, res: Response): Promise<void> {
  const input = parseCreateInput(req.body);
  const storeId = req.user?.storeId;
  if (!storeId) {
    throw new HttpError(403, 'Manager has no store');
  }

  const product = await managerProductService.createProduct(input, storeId);
  res.status(201).json({ success: true, product });
}

function parseIdParam(req: Request): string {
  const rawId = req.params.id;
  return typeof rawId === 'string' ? rawId : rawId[0];
}

function parseUpdateInput(body: unknown): UpdateManagerProductInput {
  const source = parseBody(body);
  const changes: UpdateManagerProductInput = {};

  if ('name' in source) {
    changes.name = parseString(source['name'], 'name');
  }
  if ('description' in source) {
    changes.description = parseString(source['description'], 'description');
  }
  if ('image' in source) {
    changes.image = parseString(source['image'], 'image');
  }
  if ('unit' in source) {
    changes.unit = parseString(source['unit'], 'unit');
  }
  if ('categoryId' in source) {
    const categoryIdText = parseString(source['categoryId'], 'categoryId');
    if (!ObjectId.isValid(categoryIdText)) {
      throw new HttpError(400, 'Invalid categoryId');
    }
    changes.categoryId = new ObjectId(categoryIdText);
  }
  if ('price' in source) {
    changes.price = parseNonNegativeNumber(source['price'], 'price');
  }
  if ('discountPrice' in source) {
    const rawDiscountPrice = source['discountPrice'];
    changes.discountPrice =
      rawDiscountPrice === null ? null : parseNonNegativeNumber(rawDiscountPrice, 'discountPrice');
  }
  if ('stock' in source) {
    changes.stock = parseWholeNumber(source['stock'], 'stock');
  }
  if ('lowStockThreshold' in source) {
    changes.lowStockThreshold = parseWholeNumber(
      source['lowStockThreshold'],
      'lowStockThreshold',
    );
  }

  return changes;
}

function requireStoreId(req: Request) {
  const storeId = req.user?.storeId;
  if (!storeId) {
    throw new HttpError(403, 'Manager has no store');
  }
  return storeId;
}

async function getStoreProduct(req: Request, res: Response): Promise<void> {
  const storeId = requireStoreId(req);
  const product = await managerProductService.getStoreProduct(storeId, parseIdParam(req));
  res.json({ success: true, product });
}

async function updateStoreProduct(req: Request, res: Response): Promise<void> {
  const storeId = requireStoreId(req);
  const changes = parseUpdateInput(req.body);
  const product = await managerProductService.updateStoreProduct(
    storeId,
    parseIdParam(req),
    changes,
  );
  res.json({ success: true, product });
}

async function deleteStoreProduct(req: Request, res: Response): Promise<void> {
  const storeId = requireStoreId(req);
  await managerProductService.deleteStoreProduct(storeId, parseIdParam(req));
  res.json({ success: true });
}

export default {
  listStoreProducts,
  createProduct,
  getStoreProduct,
  updateStoreProduct,
  deleteStoreProduct,
};
