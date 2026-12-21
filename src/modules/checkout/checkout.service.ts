import { ObjectId } from 'mongodb';
import { DELIVERY_CHARGE, PAYMENT_CURRENCY } from '../../config/constants.ts';
import { database } from '../../config/db.ts';
import { env } from '../../config/env.ts';
import { HttpError } from '../../lib/httpError.ts';
import { stripe } from '../../lib/stripe.ts';
import { cartCollection } from '../cart/cart.model.ts';
import {
  orderCollection,
  type DeliveryAddress,
  type Order,
  type OrderItem,
} from '../order/order.model.ts';
import { paymentCollection, type Payment } from '../payment/payment.model.ts';
import { productCollection } from '../product/product.model.ts';

type Store = {
  _id: ObjectId;
  status: string;
};

const storeCollection = database.collection<Store>('stores');

export type CheckoutResult = {
  url: string | null;
  orderId: string;
};

function generateOrderNumber(now: Date): string {
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = String(now.getUTCDate()).padStart(2, '0');
  const random = String(Math.floor(Math.random() * 10000)).padStart(4, '0');
  return `GB-${year}${month}${day}-${random}`;
}

async function createCheckout(
  userId: ObjectId,
  deliveryAddress: DeliveryAddress,
): Promise<CheckoutResult> {
  const cart = await cartCollection.findOne({ userId });
  const entries = cart?.items ?? [];
  if (entries.length === 0) {
    throw new HttpError(400, 'Your cart is empty');
  }

  const products = await productCollection
    .find({ _id: { $in: entries.map((entry) => entry.productId) } })
    .toArray();
  const productsById = new Map(products.map((product) => [product._id.toHexString(), product]));

  const storeIds = [...new Set(products.map((product) => product.storeId))];
  const stores = await storeCollection.find({ _id: { $in: storeIds } }).toArray();
  const storesById = new Map(stores.map((store) => [store._id.toHexString(), store]));

  const orderItems: OrderItem[] = [];
  let subtotal = 0;
  let discount = 0;

  for (const entry of entries) {
    const product = productsById.get(entry.productId.toHexString());
    if (!product) {
      throw new HttpError(400, 'A product in your cart is no longer available');
    }

    const store = storesById.get(product.storeId.toHexString());
    if (!store || store.status !== 'active') {
      throw new HttpError(400, `The store for "${product.name}" is inactive`);
    }

    if (product.stock < entry.quantity) {
      throw new HttpError(400, `Insufficient stock for "${product.name}"`);
    }

    orderItems.push({
      productId: product._id,
      name: product.name,
      image: product.image,
      unit: product.unit,
      price: product.price,
      discountPrice: product.discountPrice ?? null,
      quantity: entry.quantity,
    });

    subtotal += product.price * entry.quantity;
    if (product.discountPrice != null && product.discountPrice < product.price) {
      discount += (product.price - product.discountPrice) * entry.quantity;
    }
  }

  const deliveryCharge = DELIVERY_CHARGE;
  const totalAmount = subtotal - discount + deliveryCharge;

  const now = new Date();
  const order: Order = {
    _id: new ObjectId(),
    orderNumber: generateOrderNumber(now),
    userId,
    storeId: storeIds[0],
    items: orderItems,
    subtotal,
    discount,
    deliveryCharge,
    totalAmount,
    deliveryAddress,
    orderStatus: 'Pending',
    paymentMethod: 'stripe',
    paymentStatus: 'unpaid',
    paymentId: null,
    createdAt: now,
    updatedAt: now,
  };

  await orderCollection.insertOne(order);

  const payment: Payment = {
    _id: new ObjectId(),
    orderId: order._id,
    userId,
    method: 'stripe',
    stripeSessionId: null,
    transactionId: null,
    amount: totalAmount,
    currency: PAYMENT_CURRENCY,
    status: 'unpaid',
    paidAt: null,
    createdAt: now,
  };

  await paymentCollection.insertOne(payment);

  await orderCollection.updateOne(
    { _id: order._id },
    { $set: { paymentId: payment._id, updatedAt: new Date() } },
  );

  const orderId = order._id.toHexString();

  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    currency: PAYMENT_CURRENCY,
    line_items: [
      ...orderItems.map((item) => {
        const effectivePrice = item.discountPrice ?? item.price;
        return {
          price_data: {
            currency: PAYMENT_CURRENCY,
            product_data: { name: item.name },
            unit_amount: Math.round(effectivePrice * 100),
          },
          quantity: item.quantity,
        };
      }),
      {
        price_data: {
          currency: PAYMENT_CURRENCY,
          product_data: { name: 'Delivery charge' },
          unit_amount: Math.round(deliveryCharge * 100),
        },
        quantity: 1,
      },
    ],
    success_url: `${env.clientOrigin}/payment/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${env.clientOrigin}/payment/cancel?orderId=${orderId}`,
    metadata: { orderId },
  });

  await paymentCollection.updateOne(
    { _id: payment._id },
    { $set: { stripeSessionId: session.id } },
  );

  return { url: session.url, orderId };
}

export default { createCheckout };
