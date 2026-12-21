import type { ObjectId } from 'mongodb';
import { database } from '../../config/db.ts';

export type Payment = {
  _id: ObjectId;
  orderId: ObjectId;
  userId: ObjectId;
  method: 'stripe';
  stripeSessionId: string | null;
  transactionId: string | null;
  amount: number;
  currency: string;
  status: 'unpaid' | 'paid' | 'failed';
  paidAt: Date | null;
  createdAt: Date;
};

export const paymentCollection = database.collection<Payment>('payments');

void paymentCollection
  .createIndex(
    { stripeSessionId: 1 },
    { unique: true, partialFilterExpression: { stripeSessionId: { $type: 'string' } } },
  )
  .catch((error: unknown) => {
    console.error('Failed to create unique index on payments.stripeSessionId', error);
  });
