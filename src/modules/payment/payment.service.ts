import type { ObjectId } from 'mongodb';
import { HttpError } from '../../lib/httpError.ts';
import { stripe } from '../../lib/stripe.ts';
import { cartCollection } from '../cart/cart.model.ts';
import { orderCollection, type Order } from '../order/order.model.ts';
import { productCollection } from '../product/product.model.ts';
import { paymentCollection } from './payment.model.ts';

export type VerifyResult =
  | { paid: true; order: Order }
  | { paid: false };

async function finalizePaidSession(sessionId: string): Promise<Order | null> {
  const session = await stripe.checkout.sessions.retrieve(sessionId);
  if (session.payment_status !== 'paid') {
    return null;
  }

  const payment = await paymentCollection.findOne({ stripeSessionId: session.id });
  if (!payment) {
    throw new HttpError(404, 'Payment not found');
  }

  const order = await orderCollection.findOne({ _id: payment.orderId });
  if (!order) {
    throw new HttpError(404, 'Order not found');
  }

  const now = new Date();
  const transactionId =
    typeof session.payment_intent === 'string'
      ? session.payment_intent
      : (session.payment_intent?.id ?? null);

  const updatedPayment = await paymentCollection.findOneAndUpdate(
    { _id: payment._id, status: { $ne: 'paid' } },
    { $set: { status: 'paid', paidAt: now, transactionId } },
  );

  if (!updatedPayment) {
    return null;
  }

  const updatedOrder = await orderCollection.findOneAndUpdate(
    { _id: order._id },
    { $set: { paymentStatus: 'paid', updatedAt: now } },
    { returnDocument: 'after' },
  );

  for (const item of order.items) {
    await productCollection.updateOne(
      { _id: item.productId, stock: { $gte: item.quantity } },
      { $inc: { stock: -item.quantity } },
    );
  }

  await cartCollection.updateOne(
    { userId: payment.userId },
    { $set: { items: [], storeId: null, updatedAt: now.toISOString() } },
  );

  return updatedOrder ?? order;
}

async function verifyPayment(sessionId: string, userId: ObjectId): Promise<VerifyResult> {
  const session = await stripe.checkout.sessions.retrieve(sessionId);

  const payment = await paymentCollection.findOne({ stripeSessionId: session.id, userId });
  if (!payment) {
    throw new HttpError(404, 'Payment not found');
  }

  if (session.payment_status !== 'paid') {
    return { paid: false };
  }

  const order = await orderCollection.findOne({ _id: payment.orderId });
  if (!order) {
    throw new HttpError(404, 'Order not found');
  }

  const finalizedOrder = await finalizePaidSession(sessionId);
  return { paid: true, order: finalizedOrder ?? order };
}

async function cancelOrder(orderId: ObjectId, userId: ObjectId): Promise<void> {
  const order = await orderCollection.findOneAndUpdate(
    { _id: orderId, userId, paymentStatus: 'unpaid' },
    {
      $set: {
        paymentStatus: 'failed',
        orderStatus: 'Cancelled',
        updatedAt: new Date(),
      },
    },
  );
  if (!order) {
    throw new HttpError(404, 'Unpaid order not found');
  }

  await paymentCollection.updateOne({ orderId: order._id }, { $set: { status: 'failed' } });
}

export default { verifyPayment, finalizePaidSession, cancelOrder };
