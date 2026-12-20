import type { Request, Response } from 'express';
import '../../types/express-user.ts';
import managerProductService from './manager-product.service.ts';

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 48;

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

export default { listStoreProducts };
