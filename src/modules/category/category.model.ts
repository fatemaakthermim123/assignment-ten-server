import type { ObjectId } from 'mongodb';
import { database } from '../../config/db.ts';

export type Category = {
  _id: ObjectId;
  name: string;
  slug: string;
  image: string;
  createdAt: string;
};

export const categoryCollection = database.collection<Category>('categories');
