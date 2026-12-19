import type { ObjectId } from 'mongodb';
import { database } from '../../config/db.ts';

export type Product = {
  _id: ObjectId;
  name: string;
  description: string;
  image: string;
  categoryId: ObjectId;
  storeId: ObjectId;
  price: number;
  discountPrice: number;
  unit: string;
  stock: number;
  lowStockThreshold: number;
  createdAt: string;
  updatedAt: string;
};

export const productCollection = database.collection<Product>('products');
