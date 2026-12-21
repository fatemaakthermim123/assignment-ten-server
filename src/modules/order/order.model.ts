import type { ObjectId } from 'mongodb';
import { database } from '../../config/db.ts';

export type OrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Processing'
  | 'Ready for Delivery'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Cancelled';

export type OrderItem = {
  productId: ObjectId;
  name: string;
  image: string;
  unit: string;
  price: number;
  discountPrice: number | null;
  quantity: number;
};

export type DeliveryAddress = {
  name: string;
  phone: string;
  address: string;
};

export type Order = {
  _id: ObjectId;
  orderNumber: string;
  userId: ObjectId;
  storeId: ObjectId;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  deliveryCharge: number;
  totalAmount: number;
  deliveryAddress: DeliveryAddress;
  orderStatus: OrderStatus;
  paymentMethod: 'stripe';
  paymentStatus: 'unpaid' | 'paid' | 'failed';
  paymentId: ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
};

export const orderCollection = database.collection<Order>('orders');

void orderCollection.createIndex({ orderNumber: 1 }, { unique: true }).catch((error: unknown) => {
  console.error('Failed to create unique index on orders.orderNumber', error);
});
