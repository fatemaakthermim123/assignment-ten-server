import type { ObjectId } from 'mongodb';
import { productCollection, type Product } from './product.model.ts';

type CategoryRef = {
  _id: ObjectId;
  name: string;
};

type StoreRef = {
  _id: ObjectId;
  name: string;
  status: string;
};

type AggregatedProduct = Product & {
  category: CategoryRef;
  store: StoreRef;
};

type ListItem = {
  _id: ObjectId;
  name: string;
  description: string;
  image: string;
  price: number;
  discountPrice: number;
  unit: string;
  stock: number;
  categoryId: ObjectId;
  categoryName: string;
  storeId: ObjectId;
  storeName: string;
  createdAt: string;
};

type FacetResult = {
  items: AggregatedProduct[];
  meta: Array<{ total: number }>;
};

export type ProductPage = {
  items: ListItem[];
  total: number;
  totalPages: number;
};

function toListItem(product: AggregatedProduct): ListItem {
  return {
    _id: product._id,
    name: product.name,
    description: product.description,
    image: product.image,
    price: product.price,
    discountPrice: product.discountPrice,
    unit: product.unit,
    stock: product.stock,
    categoryId: product.categoryId,
    categoryName: product.category.name,
    storeId: product.storeId,
    storeName: product.store.name,
    createdAt: product.createdAt,
  };
}

async function listProducts(page: number, limit: number): Promise<ProductPage> {
  const [result] = await productCollection
    .aggregate<FacetResult>([
      {
        $lookup: {
          from: 'categories',
          localField: 'categoryId',
          foreignField: '_id',
          as: 'category',
        },
      },
      {
        $lookup: {
          from: 'stores',
          localField: 'storeId',
          foreignField: '_id',
          as: 'store',
        },
      },
      { $unwind: '$category' },
      { $unwind: '$store' },
      { $match: { 'store.status': 'active' } },
      { $sort: { createdAt: -1, _id: -1 } },
      {
        $facet: {
          items: [{ $skip: (page - 1) * limit }, { $limit: limit }],
          meta: [{ $count: 'total' }],
        },
      },
    ])
    .toArray();

  const total = result?.meta[0]?.total ?? 0;

  return {
    items: (result?.items ?? []).map(toListItem),
    total,
    totalPages: Math.ceil(total / limit),
  };
}

export default { listProducts };
