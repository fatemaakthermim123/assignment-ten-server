import { ObjectId, type Document } from 'mongodb';
import { HttpError } from '../../lib/httpError.ts';
import { categoryCollection } from '../category/category.model.ts';
import { productCollection, type Product } from '../product/product.model.ts';

export type CreateManagerProductInput = {
  name: string;
  description: string;
  image: string;
  categoryId: ObjectId;
  price: number;
  discountPrice: number | null;
  unit: string;
  stock: number;
  lowStockThreshold: number;
};

export type UpdateManagerProductInput = Partial<CreateManagerProductInput>;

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

async function createProduct(
  input: CreateManagerProductInput,
  storeId: ObjectId,
): Promise<Product> {
  const category = await categoryCollection.findOne({ _id: input.categoryId });
  if (!category) {
    throw new HttpError(400, 'categoryId does not exist');
  }

  const now = new Date().toISOString();
  const product = {
    _id: new ObjectId(),
    ...input,
    storeId,
    createdAt: now,
    updatedAt: now,
  } as Product;

  await productCollection.insertOne(product);
  return product;
}

async function findStoreProduct(
  storeId: ObjectId,
  id: ObjectId,
): Promise<AggregatedProduct | null> {
  const [product] = await productCollection
    .aggregate<AggregatedProduct>([
      { $match: { _id: id, storeId } },
      {
        $lookup: {
          from: 'categories',
          localField: 'categoryId',
          foreignField: '_id',
          as: 'category',
        },
      },
      { $unwind: { path: '$category', preserveNullAndEmptyArrays: true } },
      { $limit: 1 },
    ])
    .toArray();

  return product ?? null;
}

async function getStoreProduct(
  storeId: ObjectId,
  id: string,
): Promise<ManagerProductItem> {
  if (!ObjectId.isValid(id)) {
    throw new HttpError(404, 'Product not found');
  }

  const product = await findStoreProduct(storeId, new ObjectId(id));
  if (!product) {
    throw new HttpError(404, 'Product not found');
  }

  return toItem(product);
}

async function updateStoreProduct(
  storeId: ObjectId,
  id: string,
  changes: UpdateManagerProductInput,
): Promise<ManagerProductItem> {
  if (!ObjectId.isValid(id)) {
    throw new HttpError(404, 'Product not found');
  }

  const objectId = new ObjectId(id);
  const existing = await findStoreProduct(storeId, objectId);
  if (!existing) {
    throw new HttpError(404, 'Product not found');
  }

  if (changes.categoryId) {
    const category = await categoryCollection.findOne({ _id: changes.categoryId });
    if (!category) {
      throw new HttpError(400, 'categoryId does not exist');
    }
  }

  const price = changes.price ?? existing.price;
  const discountPrice: number | null =
    changes.discountPrice !== undefined ? changes.discountPrice : existing.discountPrice;
  if (discountPrice !== null && discountPrice >= price) {
    throw new HttpError(400, 'discountPrice must be less than price');
  }

  await productCollection.updateOne(
    { _id: objectId, storeId },
    { $set: { ...changes, updatedAt: new Date().toISOString() } as Partial<Product> },
  );

  const updated = await findStoreProduct(storeId, objectId);
  if (!updated) {
    throw new HttpError(404, 'Product not found');
  }

  return toItem(updated);
}

async function deleteStoreProduct(storeId: ObjectId, id: string): Promise<void> {
  if (!ObjectId.isValid(id)) {
    throw new HttpError(404, 'Product not found');
  }

  const result = await productCollection.deleteOne({ _id: new ObjectId(id), storeId });
  if (result.deletedCount === 0) {
    throw new HttpError(404, 'Product not found');
  }
}

export default {
  listStoreProducts,
  createProduct,
  getStoreProduct,
  updateStoreProduct,
  deleteStoreProduct,
};
