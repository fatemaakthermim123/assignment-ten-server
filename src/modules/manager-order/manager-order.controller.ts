import type { Request, Response } from 'express';
import { ObjectId } from 'mongodb';
import { HttpError } from '../../lib/httpError.ts';
import type { OrderStatus } from '../order/order.model.ts';
import '../../types/express-user.ts';
import managerOrderService, { type ManagerOrderQuery } from './manager-order.service.ts';

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 50;
const ORDER_STATUSES: readonly OrderStatus[] = [
  'Pending',
  'Confirmed',
  'Processing',
  'Ready for Delivery',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
];

function requireStoreId(req: Request): ObjectId | null {
  const user = req.user;
  if (!user) {
    throw new HttpError(401, 'Unauthorized');
  }
  return user.storeId;
}

function parseBody(body: unknown): Record<string, unknown> {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new HttpError(400, 'Invalid request body');
  }
  return body as Record<string, unknown>;
}

function parsePositiveInt(value: unknown, fallback: number, max?: number): number {
  const parsed = typeof value === 'string' ? Number(value) : NaN;
  if (!Number.isInteger(parsed) || parsed < 1) {
    return fallback;
  }
  return max === undefined ? parsed : Math.min(parsed, max);
}

function parseOrderStatus(value: unknown): OrderStatus | undefined {
  if (typeof value !== 'string' || value.trim() === '') {
    return undefined;
  }
  if (!ORDER_STATUSES.includes(value as OrderStatus)) {
    throw new HttpError(400, 'Invalid orderStatus');
  }
  return value as OrderStatus;
}

function parseQuery(req: Request): ManagerOrderQuery {
  return {
    page: parsePositiveInt(req.query.page, DEFAULT_PAGE),
    limit: parsePositiveInt(req.query.limit, DEFAULT_LIMIT, MAX_LIMIT),
    orderStatus: parseOrderStatus(req.query.orderStatus),
  };
}

async function getOrders(req: Request, res: Response): Promise<void> {
  const query = parseQuery(req);
  const { items, total, totalPages } = await managerOrderService.listOrders(
    requireStoreId(req),
    query,
  );
  const { page, limit } = query;

  res.json({ success: true, items, page, limit, total, totalPages });
}

function parseStatus(value: unknown): OrderStatus {
  if (typeof value !== 'string' || !ORDER_STATUSES.includes(value as OrderStatus)) {
    throw new HttpError(400, 'Invalid status');
  }
  return value as OrderStatus;
}

async function updateStatus(req: Request, res: Response): Promise<void> {
  const rawId = req.params.id;
  const id = typeof rawId === 'string' ? rawId : rawId[0];
  if (typeof id !== 'string' || !ObjectId.isValid(id)) {
    throw new HttpError(400, 'Invalid order id');
  }
  const status = parseStatus(parseBody(req.body)['status']);

  await managerOrderService.updateStatus(requireStoreId(req), new ObjectId(id), status);
  res.json({ success: true });
}

export default { getOrders, updateStatus };
