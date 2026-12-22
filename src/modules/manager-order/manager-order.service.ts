import type { ObjectId, Document } from 'mongodb';
import { HttpError } from '../../lib/httpError.ts';
import {
  orderCollection,
  type Order,
  type OrderStatus,
} from '../order/order.model.ts';
import { productCollection } from '../product/product.model.ts';

export type ManagerOrderQuery = {
  page: number;
  limit: number;
  orderStatus?: OrderStatus;
};

export type ManagerOrderItem = Pick<
  Order,
  | 'orderNumber'
  | 'createdAt'
  | 'totalAmount'
  | 'paymentStatus'
  | 'orderStatus'
  | 'items'
  | 'deliveryAddress'
> & { _id: string; customerName: string };

export type ManagerOrderPage = {
  items: ManagerOrderItem[];
  total: number;
  totalPages: number;
};

type FacetResult = {
  items: ManagerOrderItem[];
  meta: Array<{ total: number }>;
};

async function listOrders(
  storeId: ObjectId | null,
  query: ManagerOrderQuery,
): Promise<ManagerOrderPage> {
  const match: Document = { storeId, paymentStatus: 'paid' };
  if (query.orderStatus) {
    match.orderStatus = query.orderStatus;
  }

  const pipeline: Document[] = [
    { $match: match },
    {
      $lookup: {
        from: 'user',
        localField: 'userId',
        foreignField: '_id',
        as: 'customer',
      },
    },
    {
      $addFields: {
        customerName: { $ifNull: [{ $arrayElemAt: ['$customer.name', 0] }, ''] },
      },
    },
    { $sort: { createdAt: -1, _id: -1 } },
    {
      $facet: {
        items: [
          { $skip: (query.page - 1) * query.limit },
          { $limit: query.limit },
          {
            $project: {
              _id: { $toString: '$_id' },
              orderNumber: 1,
              customerName: 1,
              createdAt: 1,
              totalAmount: 1,
              paymentStatus: 1,
              orderStatus: 1,
              items: 1,
              deliveryAddress: 1,
            },
          },
        ],
        meta: [{ $count: 'total' }],
      },
    },
  ];

  const [result] = await orderCollection.aggregate<FacetResult>(pipeline).toArray();
  const total = result?.meta[0]?.total ?? 0;

  return {
    items: result?.items ?? [],
    total,
    totalPages: Math.ceil(total / query.limit),
  };
}

const STATUS_FLOW: readonly OrderStatus[] = [
  'Pending',
  'Confirmed',
  'Processing',
  'Ready for Delivery',
  'Out for Delivery',
  'Delivered',
];

const CANCELLABLE: readonly OrderStatus[] = [
  'Pending',
  'Confirmed',
  'Processing',
  'Ready for Delivery',
];

function isAllowedTransition(current: OrderStatus, next: OrderStatus): boolean {
  const index = STATUS_FLOW.indexOf(current);
  if (index !== -1 && index + 1 < STATUS_FLOW.length && STATUS_FLOW[index + 1] === next) {
    return true;
  }
  return next === 'Cancelled' && CANCELLABLE.includes(current);
}

async function updateStatus(
  storeId: ObjectId | null,
  orderId: ObjectId,
  status: OrderStatus,
): Promise<void> {
  const filter: Document = { _id: orderId, storeId };
  const order = await orderCollection.findOne(filter);
  if (!order) {
    throw new HttpError(404, 'Order not found');
  }
  if (!isAllowedTransition(order.orderStatus, status)) {
    throw new HttpError(400, 'Invalid order status transition');
  }

  await orderCollection.updateOne(
    filter,
    { $set: { orderStatus: status, updatedAt: new Date() } },
  );

  if (status === 'Cancelled' && order.paymentStatus === 'paid') {
    for (const item of order.items) {
      await productCollection.updateOne(
        { _id: item.productId },
        { $inc: { stock: item.quantity } },
      );
    }
  }
}

export default { listOrders, updateStatus };
