import type { ObjectId, Document } from 'mongodb';
import { HttpError } from '../../lib/httpError.ts';
import { orderCollection, type Order, type OrderStatus } from '../order/order.model.ts';
import { paymentCollection } from '../payment/payment.model.ts';

export type CustomerOrderQuery = {
  page: number;
  limit: number;
  orderStatus?: OrderStatus;
};

export type CustomerOrderItem = Pick<
  Order,
  | 'orderNumber'
  | 'createdAt'
  | 'totalAmount'
  | 'paymentStatus'
  | 'orderStatus'
  | 'paymentMethod'
  | 'items'
> & { _id: string; storeName: string };

export type CustomerOrderPage = {
  items: CustomerOrderItem[];
  total: number;
  totalPages: number;
};

type FacetResult = {
  items: CustomerOrderItem[];
  meta: Array<{ total: number }>;
};

async function listOrders(
  userId: ObjectId,
  query: CustomerOrderQuery,
): Promise<CustomerOrderPage> {
  const match: Document = { userId };
  if (query.orderStatus) {
    match.orderStatus = query.orderStatus;
  }

  const pipeline: Document[] = [
    { $match: match },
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
              storeName: 1,
              createdAt: 1,
              totalAmount: 1,
              paymentStatus: 1,
              orderStatus: 1,
              paymentMethod: 1,
              items: 1,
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

async function cancelOrder(orderId: ObjectId, userId: ObjectId): Promise<void> {
  const order = await orderCollection.findOne({ _id: orderId, userId });
  if (!order) {
    throw new HttpError(404, 'Order not found');
  }
  if (order.orderStatus !== 'Pending' || order.paymentStatus === 'paid') {
    throw new HttpError(400, 'Paid orders cannot be cancelled');
  }

  await orderCollection.updateOne(
    {
      _id: orderId,
      userId,
      orderStatus: 'Pending',
      paymentStatus: { $ne: 'paid' },
    },
    { $set: { orderStatus: 'Cancelled', updatedAt: new Date() } },
  );

  await paymentCollection.updateOne(
    { orderId: order._id, status: 'unpaid' },
    { $set: { status: 'failed' } },
  );
}

export default { listOrders, cancelOrder };
