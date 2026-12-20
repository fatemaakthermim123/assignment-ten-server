import type { Document, ObjectId } from 'mongodb';
import { productCollection, type Product } from '../product/product.model.ts';

export type ManagerProductQuery = {
  page: number;
  limit: number;
  search?: string;
};

type CategoryRef = {
  _id: ObjectId;
  name: string;
};

type AggregatedProduct = Product & { category?: CategoryRef };

type ManagerProductItem = Omit<AggregatedProduct, 'category'> & {
  categoryName: string;
};

type FacetResult = {
  items: AggregatedProduct[];
  meta: Array<{ total: number }>;
};

export type ManagerProductPage = {
  items: ManagerProductItem[];
  total: number;
  totalPages: number;
};

function toItem(product: AggregatedProduct): ManagerProductItem {
  const { category, ...fields } = product;
  return { ...fields, categoryName: category?.name ?? '' };
}

async function listStoreProducts(
  storeId: ObjectId | null,
  query: ManagerProductQuery,
): Promise<ManagerProductPage> {
  if (!storeId) {
    return { items: [], total: 0, totalPages: 0 };
  }

  const match: Document = { storeId };
  if (query.search) {
    const escaped = query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    match.name = { $regex: escaped, $options: 'i' };
  }

  const pipeline: Document[] = [
    { $match: match },
    {
      $lookup: {
        from: 'categories',
        localField: 'categoryId',
        foreignField: '_id',
        as: 'category',
      },
    },
    { $unwind: { path: '$category', preserveNullAndEmptyArrays: true } },
    { $sort: { createdAt: -1, _id: -1 } },
    {
      $facet: {
        items: [{ $skip: (query.page - 1) * query.limit }, { $limit: query.limit }],
        meta: [{ $count: 'total' }],
      },
    },
  ];

  const [result] = await productCollection.aggregate<FacetResult>(pipeline).toArray();
  const total = result?.meta[0]?.total ?? 0;

  return {
    items: (result?.items ?? []).map(toItem),
    total,
    totalPages: Math.ceil(total / query.limit),
  };
}

export default { listStoreProducts };
