import type { ObjectId } from 'mongodb';
import { database } from '../../config/db.ts';

export type User = {
  _id: ObjectId;
  name: string;
  email: string;
  image?: string | null;
  role: 'customer' | 'manager' | 'admin';
  accountStatus: 'active' | 'inactive';
  storeId?: string | null;
  storeName?: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type SafeUser = Omit<User, 'storeId'> & { storeId: ObjectId | null };

export const userCollection = database.collection<User>('user');
