import type { ObjectId } from 'mongodb';
import { database } from '../../config/db.ts';
import { DELIVERY_CHARGE } from '../../config/constants.ts';
import { HttpError } from '../../lib/httpError.ts';
import { productCollection } from '../product/product.model.ts';
import type { Cart, CartItem } from './cart.model.ts';
import { cartCollection } from './cart.model.ts';

type Store = {
  _id: ObjectId;
  status: string;
};

const storeCollection = database.collection<Store>('stores');

type CartProduct = {
  _id: ObjectId;
  name: string;
  image: string;
  unit: string;
  price: number;
  discountPrice: number | null;
  stock: number;
  storeId: ObjectId;
  storeName: string;
};

export type CartItemDetail = {
  productId: ObjectId;
  name: string;
  image: string;
  unit: string;
  price: number;
  discountPrice: number | null;
  stock: number;
  storeId: ObjectId;
  storeName: string;
  quantity: number;
};

export type CartSummary = {
  totalQuantity: number;
  subtotal: number;
  discount: number;
  total: number;
  deliveryCharge: number;
  payableTotal: number;
};

export type CartView = {
  items: CartItemDetail[];
  summary: CartSummary;
};

function buildSummary(items: CartItemDetail[]): CartSummary {
  let totalQuantity = 0;
  let subtotal = 0;
  let discount = 0;

  for (const item of items) {
    totalQuantity += item.quantity;
    subtotal += item.price * item.quantity;
    if (item.discountPrice !== null && item.discountPrice < item.price) {
      discount += (item.price - item.discountPrice) * item.quantity;
    }
  }

  const total = subtotal - discount;
  const deliveryCharge = items.length === 0 ? 0 : DELIVERY_CHARGE;

  return {
    totalQuantity,
    subtotal,
    discount,
    total,
    deliveryCharge,
    payableTotal: total + deliveryCharge,
  };
}

async function getCart(userId: ObjectId): Promise<CartView> {
  const cart: Cart | null = await cartCollection.findOne({ userId });
  const entries: CartItem[] = cart?.items ?? [];
  if (entries.length === 0) {
    return { items: [], summary: buildSummary([]) };
  }

  const products = await productCollection
    .aggregate<CartProduct>([
      { $match: { _id: { $in: entries.map((entry) => entry.productId) } } },
      {
        $lookup: {
          from: 'stores',
          localField: 'storeId',
          foreignField: '_id',
          as: 'store',
        },
      },
      {
        $addFields: {
          storeName: { $ifNull: [{ $arrayElemAt: ['$store.name', 0] }, ''] },
        },
      },
      {
        $project: {
          name: 1,
          image: 1,
          unit: 1,
          price: 1,
          discountPrice: 1,
          stock: 1,
          storeId: 1,
          storeName: 1,
        },
      },
    ])
    .toArray();

  const byId = new Map(products.map((product) => [product._id.toHexString(), product]));
  const items: CartItemDetail[] = [];

  for (const entry of entries) {
    const product = byId.get(entry.productId.toHexString());
    if (!product) {
      continue;
    }
    items.push({
      productId: product._id,
      name: product.name,
      image: product.image,
      unit: product.unit,
      price: product.price,
      discountPrice: product.discountPrice,
      stock: product.stock,
      storeId: product.storeId,
      storeName: product.storeName,
      quantity: entry.quantity,
    });
  }

  return { items, summary: buildSummary(items) };
}

async function addItem(
  userId: ObjectId,
  productId: ObjectId,
  quantity: number,
): Promise<void> {
  const product = await productCollection.findOne({ _id: productId });
  if (!product) {
    throw new HttpError(404, 'Product not found');
  }

  const store = await storeCollection.findOne({ _id: product.storeId });
  if (!store || store.status !== 'active') {
    throw new HttpError(404, 'Product not found');
  }

  if (product.stock <= 0) {
    throw new HttpError(400, 'Product is out of stock');
  }

  const cart = await cartCollection.findOne({ userId });
  if (cart?.storeId && !cart.storeId.equals(product.storeId)) {
    throw new HttpError(409, 'Your cart has items from another store.', 'DIFFERENT_STORE');
  }

  const existing = cart?.items.find((item) => item.productId.equals(productId));
  const items: CartItem[] = existing
    ? (cart?.items ?? []).map((item) =>
        item.productId.equals(productId)
          ? { ...item, quantity: Math.min(item.quantity + quantity, product.stock) }
          : item,
      )
    : [...(cart?.items ?? []), { productId, quantity: Math.min(quantity, product.stock) }];

  await cartCollection.updateOne(
    { userId },
    {
      $set: { items, storeId: product.storeId, updatedAt: new Date().toISOString() },
      $setOnInsert: { userId },
    },
    { upsert: true },
  );
}

async function updateItemQuantity(
  userId: ObjectId,
  productId: ObjectId,
  quantity: number,
): Promise<void> {
  const cart = await cartCollection.findOne({ userId });
  if (!cart?.items.some((item) => item.productId.equals(productId))) {
    throw new HttpError(404, 'Cart item not found');
  }

  const product = await productCollection.findOne({ _id: productId });
  if (!product || product.stock < 1) {
    throw new HttpError(400, 'Product is out of stock');
  }

  const items = cart.items.map((item) =>
    item.productId.equals(productId)
      ? { ...item, quantity: Math.min(Math.max(quantity, 1), product.stock) }
      : item,
  );

  await cartCollection.updateOne(
    { userId },
    { $set: { items, updatedAt: new Date().toISOString() } },
  );
}

async function removeItem(userId: ObjectId, productId: ObjectId): Promise<void> {
  const cart = await cartCollection.findOne({ userId });
  if (!cart) {
    return;
  }

  const items = cart.items.filter((item) => !item.productId.equals(productId));
  await cartCollection.updateOne(
    { userId },
    {
      $set: {
        items,
        storeId: items.length === 0 ? null : cart.storeId,
        updatedAt: new Date().toISOString(),
      },
    },
  );
}

async function clearCart(userId: ObjectId): Promise<void> {
  await cartCollection.updateOne(
    { userId },
    {
      $set: { items: [], storeId: null, updatedAt: new Date().toISOString() },
    },
  );
}

export default { getCart, addItem, updateItemQuantity, removeItem, clearCart };
