import express, { type Request, type Response } from 'express';
import type Stripe from 'stripe';
import { env } from '../../config/env.ts';
import { stripe } from '../../lib/stripe.ts';
import { orderCollection } from '../order/order.model.ts';
import { paymentCollection } from './payment.model.ts';
import paymentService from './payment.service.ts';

async function handleWebhook(req: Request, res: Response): Promise<void> {
  const signature = req.headers['stripe-signature'];
  if (!signature) {
    console.error('Stripe webhook missing stripe-signature header');
    res.status(400).json({ success: false, message: 'Invalid signature' });
    return;
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(req.body, signature, env.stripeWebhookSecret);
  } catch (error: unknown) {
    console.error('Stripe webhook signature verification failed', error);
    res.status(400).json({ success: false, message: 'Invalid signature' });
    return;
  }

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object as Stripe.Checkout.Session;
    if (session.payment_status === 'paid') {
      await paymentService.finalizePaidSession(session.id);
    }
  } else if (event.type === 'checkout.session.expired') {
    const session = event.data.object as Stripe.Checkout.Session;
    const payment = await paymentCollection.findOneAndUpdate(
      { stripeSessionId: session.id, status: 'unpaid' },
      { $set: { status: 'failed' } },
    );
    if (payment) {
      await orderCollection.updateOne(
        { _id: payment.orderId },
        { $set: { paymentStatus: 'failed', orderStatus: 'Cancelled', updatedAt: new Date() } },
      );
    }
  }

  res.json({ success: true });
}

const paymentWebhookRouter = express.Router({ caseSensitive: true, strict: true });
paymentWebhookRouter.post('/webhook', express.raw({ type: 'application/json' }), handleWebhook);

export default paymentWebhookRouter;
