import type { Request, Response } from 'express';
import { ObjectId } from 'mongodb';
import { HttpError } from '../../lib/httpError.ts';
import type { OrderStatus } from '../order/order.model.ts';
import '../../types/express-user.ts';
import customerOrderService, { type CustomerOrderQuery } from './customer-order.service.ts';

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

function requireUserId(req: Request): ObjectId {
  const userId = req.user?._id;
  if (!userId) {
    throw new HttpError(401, 'Unauthorized');
  }
  return userId;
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

function parseQuery(req: Request): CustomerOrderQuery {
  return {
    page: parsePositiveInt(req.query.page, DEFAULT_PAGE),
    limit: parsePositiveInt(req.query.limit, DEFAULT_LIMIT, MAX_LIMIT),
    orderStatus: parseOrderStatus(req.query.orderStatus),
  };
}

async function getOrders(req: Request, res: Response): Promise<void> {
  const query = parseQuery(req);
  const { items, total, totalPages } = await customerOrderService.listOrders(
    requireUserId(req),
    query,
  );
  const { page, limit } = query;

  res.json({ success: true, items, page, limit, total, totalPages });
}

async function cancelOrder(req: Request, res: Response): Promise<void> {
  const rawId = req.params.id;
  const id = typeof rawId === 'string' ? rawId : rawId[0];
  if (typeof id !== 'string' || !ObjectId.isValid(id)) {
    throw new HttpError(400, 'Invalid order id');
  }

  await customerOrderService.cancelOrder(new ObjectId(id), requireUserId(req));
  res.json({ success: true });
}

export default { getOrders, cancelOrder };
