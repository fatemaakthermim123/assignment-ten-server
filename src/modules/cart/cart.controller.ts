import type { Request, Response } from 'express';
import { ObjectId } from 'mongodb';
import { HttpError } from '../../lib/httpError.ts';
import '../../types/express-user.ts';
import cartService from './cart.service.ts';

function requireUserId(req: Request): ObjectId {
  const userId = req.user?._id;
  if (!userId) {
    throw new HttpError(401, 'Unauthorized');
  }
  return userId;
}

function parseBody(body: unknown): Record<string, unknown> {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new HttpError(400, 'Invalid request body');
  }
  return body as Record<string, unknown>;
}

function parseProductId(value: unknown): ObjectId {
  if (typeof value !== 'string' || !ObjectId.isValid(value)) {
    throw new HttpError(400, 'Invalid productId');
  }
  return new ObjectId(value);
}

function parseQuantity(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) {
    throw new HttpError(400, 'quantity must be a whole number greater than or equal to 1');
  }
  return value;
}

async function getCart(req: Request, res: Response): Promise<void> {
  const { items, summary } = await cartService.getCart(requireUserId(req));
  res.json({ success: true, items, summary });
}

async function addItem(req: Request, res: Response): Promise<void> {
  const body = parseBody(req.body);
  const productId = parseProductId(body['productId']);
  const quantity = body['quantity'] === undefined ? 1 : parseQuantity(body['quantity']);

  await cartService.addItem(requireUserId(req), productId, quantity);
  res.json({ success: true });
}

async function updateItemQuantity(req: Request, res: Response): Promise<void> {
  const productId = parseProductId(req.params.productId);
  const quantity = parseQuantity(parseBody(req.body)['quantity']);

  await cartService.updateItemQuantity(requireUserId(req), productId, quantity);
  res.json({ success: true });
}

async function removeItem(req: Request, res: Response): Promise<void> {
  const productId = parseProductId(req.params.productId);
  await cartService.removeItem(requireUserId(req), productId);
  res.json({ success: true });
}

async function clearCart(req: Request, res: Response): Promise<void> {
  await cartService.clearCart(requireUserId(req));
  res.json({ success: true });
}

export default { getCart, addItem, updateItemQuantity, removeItem, clearCart };
