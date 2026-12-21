import type { Request, Response } from 'express';
import { ObjectId } from 'mongodb';
import { HttpError } from '../../lib/httpError.ts';
import '../../types/express-user.ts';
import paymentService from './payment.service.ts';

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

function requireSessionId(value: unknown): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new HttpError(400, 'session_id is required');
  }
  return value;
}

function parseOrderId(value: unknown): ObjectId {
  if (typeof value !== 'string' || !ObjectId.isValid(value)) {
    throw new HttpError(400, 'Invalid orderId');
  }
  return new ObjectId(value);
}

async function verify(req: Request, res: Response): Promise<void> {
  const result = await paymentService.verifyPayment(
    requireSessionId(req.query.session_id),
    requireUserId(req),
  );
  res.json({ success: true, ...result });
}

async function cancel(req: Request, res: Response): Promise<void> {
  const orderId = parseOrderId(parseBody(req.body)['orderId']);
  await paymentService.cancelOrder(orderId, requireUserId(req));
  res.json({ success: true });
}

export default { verify, cancel };
