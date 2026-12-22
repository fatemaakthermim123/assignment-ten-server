import type { Document } from 'mongodb';
import { ObjectId } from 'mongodb';
import { database } from '../../config/db.ts';
import { HttpError } from '../../lib/httpError.ts';
import { orderCollection } from '../order/order.model.ts';
import { paymentCollection } from '../payment/payment.model.ts';
import { productCollection } from '../product/product.model.ts';
import { userCollection } from '../user/user.model.ts';

type Store = {
  _id: ObjectId;
};

const storeCollection = database.collection<Store>('stores');

export type AdminDashboard = {
  totalCustomers: number;
  totalStoreManagers: number;
  totalStores: number;
  totalProducts: number;
  totalOrders: number;
  pendingOrders: number;
  deliveredOrders: number;
  totalRevenue: number;
  statusChart: Array<{ status: string; count: number }>;
  revenueByDay: Array<{ date: string; revenue: number }>;
};

export type ManagerItem = {
  _id: string;
  name: string;
  email: string;
  image: string | null;
  accountStatus: string;
  createdAt: Date;
  storeName: string;
};

export type ManagersPage = {
  items: ManagerItem[];
  total: number;
  totalPages: number;
  page: number;
  limit: number;
};

export type TransactionStatus = 'paid' | 'unpaid' | 'failed';

export type TransactionItem = {
  transactionId: string | null;
  orderNumber: string;
  customerName: string;
  amount: number;
  method: string;
  status: TransactionStatus;
  createdAt: Date;
};

export type TransactionsPage = {
  items: TransactionItem[];
  total: number;
  totalPages: number;
  page: number;
  limit: number;
};

async function getAdminDashboard(): Promise<AdminDashboard> {
  const start = new Date();
  start.setDate(start.getDate() - 7);
  const startISO = start.toISOString();

  const [
    totalCustomers,
    totalStoreManagers,
    totalStores,
    totalProducts,
    totalOrders,
    pendingOrders,
    deliveredOrders,
    paymentStats,
    orderStatusChart,
  ] = await Promise.all([
    userCollection.countDocuments({ role: 'customer' }),
    userCollection.countDocuments({ role: 'manager' }),
    storeCollection.countDocuments({}),
    productCollection.countDocuments({}),
    orderCollection.countDocuments({}),
    orderCollection.countDocuments({ orderStatus: 'Pending' }),
    orderCollection.countDocuments({ orderStatus: 'Delivered' }),
    paymentCollection.aggregate<Document>([
      { $match: { status: 'paid' } },
      {
        $group: {
          _id: null,
          totalRevenue: { $sum: '$amount' },
        },
      },
      { $project: { _id: 0 } },
    ]).toArray(),
    orderCollection.aggregate<Document>([
      {
        $group: {
          _id: '$orderStatus',
          count: { $sum: 1 },
        },
      },
      { $project: { _id: 0, status: '$_id', count: 1 } },
      { $sort: { status: 1 } },
    ]).toArray(),
  ]);

  const revenue = typeof paymentStats?.[0]?.totalRevenue === 'number' ? paymentStats[0].totalRevenue : 0;
  const statusChart = orderStatusChart.map((item) => ({
    status: String(item.status ?? ''),
    count: typeof item.count === 'number' ? item.count : 0,
  }));

  const revenueByDayResult = await paymentCollection.aggregate<Document>([
    { $match: { status: 'paid' } },
    {
      $addFields: {
        createdAtStr: {
          $dateToString: { format: '%Y-%m-%dT%H:%M:%S.%LZ', date: '$createdAt' },
        },
      },
    },
    { $match: { createdAtStr: { $gte: startISO } } },
    {
      $group: {
        _id: { $substrCP: ['$createdAtStr', 0, 10] },
        revenue: { $sum: '$amount' },
      },
    },
    { $project: { _id: 0, date: '$_id', revenue: 1 } },
    { $sort: { date: 1 } },
  ]).toArray();

  const revenueByDay = revenueByDayResult.map((item) => ({
    date: String(item.date ?? ''),
    revenue: typeof item.revenue === 'number' ? item.revenue : 0,
  }));

  return {
    totalCustomers,
    totalStoreManagers,
    totalStores,
    totalProducts,
    totalOrders,
    pendingOrders,
    deliveredOrders,
    totalRevenue: revenue,
    statusChart,
    revenueByDay,
  };
}

async function getManagers(page: number, limit: number, search?: string): Promise<ManagersPage> {
  const match: Document = { role: 'manager' };
  if (search) {
    match.$or = [
      { name: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
    ];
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
    {
      $facet: {
        items: [
          {
            $project: {
              _id: { $toString: '$_id' },
              name: 1,
              email: 1,
              image: 1,
              accountStatus: 1,
              createdAt: 1,
              storeName: 1,
            },
          },
          { $skip: (page - 1) * limit },
          { $limit: limit },
        ],
        meta: [{ $count: 'total' }],
      },
    },
  ];

  const [result] = await userCollection.aggregate<Document>(pipeline).toArray();
  const total = result?.meta[0]?.total ?? 0;
  const items = result?.items ?? [];

  return {
    items,
    total,
    totalPages: Math.ceil(total / limit),
    page,
    limit,
  };
}

async function patchManagerStatus(
  userId: ObjectId,
  accountStatus: 'active' | 'inactive',
): Promise<void> {
  const user = await userCollection.findOne({ _id: userId, role: 'manager' });
  if (!user) {
    throw new HttpError(404, 'Manager not found');
  }

  await userCollection.updateOne(
    { _id: userId },
    { $set: { accountStatus, updatedAt: new Date() } },
  );

  if (user.storeId && ObjectId.isValid(user.storeId)) {
    await storeCollection.updateOne(
      { _id: new ObjectId(user.storeId) },
      { $set: { status: accountStatus } },
    );
  }
}

async function getTransactions(
  page: number,
  limit: number,
  status?: TransactionStatus,
): Promise<TransactionsPage> {
  const match: Document = status ? { status } : {};

  const pipeline: Document[] = [
    { $match: match },
    { $sort: { createdAt: -1, _id: -1 } },
    {
      $facet: {
        items: [
          { $skip: (page - 1) * limit },
          { $limit: limit },
          {
            $lookup: {
              from: 'orders',
              localField: 'orderId',
              foreignField: '_id',
              as: 'order',
            },
          },
          { $unwind: { path: '$order', preserveNullAndEmptyArrays: true } },
          {
            $lookup: {
              from: 'user',
              localField: 'userId',
              foreignField: '_id',
              as: 'user',
            },
          },
          { $unwind: { path: '$user', preserveNullAndEmptyArrays: true } },
          {
            $project: {
              _id: 0,
              transactionId: { $ifNull: ['$transactionId', null] },
              orderNumber: { $ifNull: ['$order.orderNumber', ''] },
              customerName: { $ifNull: ['$user.name', ''] },
              amount: 1,
              method: 1,
              status: 1,
              createdAt: 1,
            },
          },
        ],
        meta: [{ $count: 'total' }],
      },
    },
  ];

  const [result] = await paymentCollection.aggregate<Document>(pipeline).toArray();
  const total = result?.meta[0]?.total ?? 0;
  const items = (result?.items ?? []) as TransactionItem[];

  return { items, total, totalPages: Math.ceil(total / limit), page, limit };
}

export default { getAdminDashboard, getManagers, patchManagerStatus, getTransactions };
