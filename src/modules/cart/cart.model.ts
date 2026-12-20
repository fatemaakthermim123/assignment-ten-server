import type { ObjectId } from 'mongodb';
import { database } from '../../config/db.ts';

export type CartItem = {
  productId: ObjectId;
  quantity: number;
};

export type Cart = {
  _id: ObjectId;
  userId: ObjectId;
  storeId: ObjectId | null;
  items: CartItem[];
  updatedAt: string;
};

export const cartCollection = database.collection<Cart>('carts');

void cartCollection.createIndex({ userId: 1 }, { unique: true }).catch((error: unknown) => {
  console.error('Failed to create unique index on carts.userId', error);
});
