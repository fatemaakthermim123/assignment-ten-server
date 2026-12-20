import { ObjectId, type Document } from 'mongodb';
import { HttpError } from '../../lib/httpError.ts';
import { productCollection, type Product } from './product.model.ts';

export type ProductSort = 'newest' | 'price_asc' | 'price_desc' | 'name_asc';

export type ProductQuery = {
  page: number;
  limit: number;
  sort: ProductSort;
  search?: string;
  category?: ObjectId;
  minPrice?: number;
  maxPrice?: number;
  inStock: boolean;
  onOffer?: boolean;
};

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

export type OfferItem = ListItem & { discountPercent: number };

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

function buildSort(sort: ProductSort): Document {
  switch (sort) {
    case 'price_asc':
      return { effectivePrice: 1, _id: 1 };
    case 'price_desc':
      return { effectivePrice: -1, _id: -1 };
    case 'name_asc':
      return { name: 1, _id: 1 };
    default:
      return { createdAt: -1, _id: -1 };
  }
}

function buildMatch(query: ProductQuery, pipeline: Document[]): void {
  const match: Document = {};

  if (query.search) {
    const escaped = query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    match.name = { $regex: escaped, $options: 'i' };
  }
  if (query.category) {
    match.categoryId = query.category;
  }
  if (query.inStock) {
    match.stock = { $gt: 0 };
  }
  if (query.onOffer) {
    match.$expr = {
      $and: [
        { $ne: ['$discountPrice', null] },
        { $lt: ['$discountPrice', '$price'] },
      ],
    };
  }

  const priceFilter: Document = {};
  if (query.minPrice !== undefined) {
    priceFilter.$gte = query.minPrice;
  }
  if (query.maxPrice !== undefined) {
    priceFilter.$lte = query.maxPrice;
  }

  const hasPriceFilter = Object.keys(priceFilter).length > 0;
  if (
    hasPriceFilter ||
    query.sort === 'price_asc' ||
    query.sort === 'price_desc'
  ) {
    pipeline.push({
      $addFields: { effectivePrice: { $ifNull: ['$discountPrice', '$price'] } },
    });
    if (hasPriceFilter) {
      match.effectivePrice = priceFilter;
    }
  }

  if (Object.keys(match).length > 0) {
    pipeline.push({ $match: match });
  }
}

async function listProducts(query: ProductQuery): Promise<ProductPage> {
  const pipeline: Document[] = [];
  buildMatch(query, pipeline);

  pipeline.push(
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
    { $sort: buildSort(query.sort) },
    {
      $facet: {
        items: [{ $skip: (query.page - 1) * query.limit }, { $limit: query.limit }],
        meta: [{ $count: 'total' }],
      },
    },
  );

  const [result] = await productCollection.aggregate<FacetResult>(pipeline).toArray();
  const total = result?.meta[0]?.total ?? 0;

  return {
    items: (result?.items ?? []).map(toListItem),
    total,
    totalPages: Math.ceil(total / query.limit),
  };
}

async function getFeatured(): Promise<ListItem[]> {
  const { items } = await listProducts({
    page: 1,
    limit: 8,
    sort: 'newest',
    inStock: true,
  });
  return items;
}

async function getProductById(id: string): Promise<ListItem> {
  if (!ObjectId.isValid(id)) {
    throw new HttpError(400, 'Invalid product id');
  }

  const [product] = await productCollection
    .aggregate<AggregatedProduct>([
      { $match: { _id: new ObjectId(id) } },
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
      { $limit: 1 },
    ])
    .toArray();

  if (!product) {
    throw new HttpError(404, 'Product not found');
  }

  return toListItem(product);
}

async function getOffers(): Promise<OfferItem[]> {
  const { items } = await listProducts({
    page: 1,
    limit: 8,
    sort: 'newest',
    inStock: true,
    onOffer: true,
  });

  return items.map((item) => ({
    ...item,
    discountPercent: Math.round(((item.price - item.discountPrice) / item.price) * 100),
  }));
}

export default { listProducts, getFeatured, getOffers, getProductById };
