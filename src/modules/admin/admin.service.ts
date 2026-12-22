import type { Document, ObjectId } from 'mongodb';
import { database } from '../../config/db.ts';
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
  totalManagers: number;
  totalStores: number;
  totalProducts: number;
  totalOrders: number;
  pendingOrders: number;
  deliveredOrders: number;
  totalRevenue: number;
  statusChart: Array<{ status: string; count: number }>;
  revenueByDay: Array<{ date: string; revenue: number }>;
};

async function getAdminDashboard(): Promise<AdminDashboard> {
  const start = new Date();
  start.setDate(start.getDate() - 7);
  const startISO = start.toISOString();

  const [
    totalCustomers,
    totalManagers,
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
    totalManagers,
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

export default { getAdminDashboard };
