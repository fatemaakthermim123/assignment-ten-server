import type { Request, Response } from 'express';
import { ObjectId } from 'mongodb';
import { HttpError } from '../../lib/httpError.ts';
import type { DeliveryAddress } from '../order/order.model.ts';
import '../../types/express-user.ts';
import checkoutService from './checkout.service.ts';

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

function requireNonEmptyString(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new HttpError(400, `${field} must be a non-empty string`);
  }
  return value;
}

async function createCheckout(req: Request, res: Response): Promise<void> {
  const body = parseBody(req.body);

  if (body['paymentMethod'] !== 'stripe') {
    throw new HttpError(400, 'paymentMethod must be "stripe"');
  }

  const rawAddress = body['deliveryAddress'];
  if (typeof rawAddress !== 'object' || rawAddress === null || Array.isArray(rawAddress)) {
    throw new HttpError(400, 'deliveryAddress must be an object');
  }
  const address = rawAddress as Record<string, unknown>;
  const deliveryAddress: DeliveryAddress = {
    name: requireNonEmptyString(address['name'], 'deliveryAddress.name'),
    phone: requireNonEmptyString(address['phone'], 'deliveryAddress.phone'),
    address: requireNonEmptyString(address['address'], 'deliveryAddress.address'),
  };

  const result = await checkoutService.createCheckout(requireUserId(req), deliveryAddress);
  res.status(201).json({ success: true, ...result });
}

export default { createCheckout };
