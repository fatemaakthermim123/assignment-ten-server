import type { Document, ObjectId } from 'mongodb';
import { orderCollection } from '../order/order.model.ts';
import { productCollection } from '../product/product.model.ts';

export type CustomerDashboard = {
  totalOrders: number;
  pendingOrders: number;
  completedOrders: number;
  cancelledOrders: number;
  statusChart: Array<{ status: string; count: number }>;
  recentOrders: Array<{
    orderNumber: string;
    totalAmount: number;
    orderStatus: string;
    createdAt: Date;
    storeName: string;
  }>;
};

export type ManagerDashboard = {
  totalProducts: number;
  available: number;
  lowStock: number;
  outOfStock: number;
  lowStockProducts: Array<{ name: string; stock: number }>;
  totalOrders: number;
  pendingOrders: number;
  completedOrders: number;
  statusChart: Array<{ status: string; count: number }>;
  totalSales: number;
  salesByDay: Array<{ date: string; sales: number }>;
};

async function getCustomerDashboard(userId: ObjectId): Promise<CustomerDashboard> {
  const match: Document = { userId };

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
        stats: [{ $group: { _id: '$orderStatus', count: { $sum: 1 } } }],
        recent: [
          { $sort: { createdAt: -1, _id: -1 } },
          { $limit: 5 },
          {
            $project: {
              _id: 0,
              orderNumber: 1,
              totalAmount: 1,
              orderStatus: 1,
              createdAt: 1,
              storeName: 1,
            },
          },
        ],
      },
    },
  ];

  const [result] = await orderCollection.aggregate<Document>(pipeline).toArray();
  const stats = result?.stats ?? [];
  const recent = result?.recent ?? [];

  let totalOrders = 0;
  let pendingOrders = 0;
  let completedOrders = 0;
  let cancelledOrders = 0;
  const statusChart: Array<{ status: string; count: number }> = [];

  for (const group of stats) {
    const count = typeof group.count === 'number' ? group.count : 0;
    totalOrders += count;
    statusChart.push({ status: String(group._id ?? ''), count });
    if (group._id === 'Pending') {
      pendingOrders = count;
    } else if (group._id === 'Delivered') {
      completedOrders = count;
    } else if (group._id === 'Cancelled') {
      cancelledOrders = count;
    }
  }

  return {
    totalOrders,
    pendingOrders,
    completedOrders,
    cancelledOrders,
    statusChart,
    recentOrders: recent,
  };
}

async function getManagerDashboard(storeId: ObjectId): Promise<ManagerDashboard> {
  const match: Document = { storeId };

  const pipeline: Document[] = [
    { $match: match },
    {
      $facet: {
        stats: [
          {
            $group: {
              _id: null,
              totalProducts: { $sum: 1 },
              available: {
                $sum: { $cond: [{ $gt: ['$stock', 0] }, 1, 0] },
              },
              lowStock: {
                $sum: {
                  $cond: [
                    {
                      $and: [{ $gt: ['$stock', 0] }, { $lte: ['$stock', '$lowStockThreshold'] }],
                    },
                    1,
                    0,
                  ],
                },
              },
              outOfStock: {
                $sum: { $cond: [{ $eq: ['$stock', 0] }, 1, 0] },
              },
            },
          },
          { $project: { _id: 0 } },
        ],
        lowStockProducts: [
          {
            $match: {
              $expr: { $lte: ['$stock', '$lowStockThreshold'] },
            },
          },
          { $sort: { stock: 1, name: 1 } },
          { $limit: 5 },
          {
            $project: {
              _id: 0,
              name: 1,
              stock: 1,
            },
          },
        ],
      },
    },
  ];

  const [result] = await productCollection.aggregate<Document>(pipeline).toArray();
  const stats = result?.stats?.[0] ?? {};
  const lowStockProducts = result?.lowStockProducts ?? [];

  const orderMatch: Document = { storeId };

  const start = new Date();
  start.setDate(start.getDate() - 7);
  const startISO = start.toISOString();

  const orderPipeline: Document[] = [
    { $match: orderMatch },
    {
      $facet: {
        summary: [
          {
            $match: {
              $nor: [{ paymentMethod: 'stripe', paymentStatus: 'unpaid' }],
            },
          },
          {
            $group: {
              _id: null,
              totalOrders: { $sum: 1 },
              pendingOrders: {
                $sum: { $cond: [{ $eq: ['$orderStatus', 'Pending'] }, 1, 0] },
              },
              completedOrders: {
                $sum: { $cond: [{ $eq: ['$orderStatus', 'Delivered'] }, 1, 0] },
              },
              totalSales: {
                $sum: {
                  $cond: [{ $eq: ['$paymentStatus', 'paid'] }, '$totalAmount', 0],
                },
              },
            },
          },
          { $project: { _id: 0 } },
        ],
        statusChart: [
          {
            $addFields: {
              status: {
                $switch: {
                  branches: [
                    {
                      case: { $eq: [{ $toLower: '$orderStatus' }, 'ready for delivery'] },
                      then: 'Ready for Delivery',
                    },
                  ],
                  default: '$orderStatus',
                },
              },
            },
          },
          { $group: { _id: '$status', count: { $sum: 1 } } },
          { $project: { _id: 0, status: '$_id', count: 1 } },
          { $sort: { status: 1 } },
        ],
        salesByDay: [
          { $match: { paymentStatus: 'paid' } },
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
              sales: { $sum: '$totalAmount' },
            },
          },
          { $project: { _id: 0, date: '$_id', sales: 1 } },
          { $sort: { date: 1 } },
        ],
      },
    },
  ];

  const [orderResult] = await orderCollection.aggregate<Document>(
    orderPipeline,
  ).toArray();
  const orderSummary = orderResult?.summary?.[0] ?? {};
  const statusChart = orderResult?.statusChart ?? [];
  const salesByDay = orderResult?.salesByDay ?? [];

  return {
    totalProducts: typeof stats.totalProducts === 'number' ? stats.totalProducts : 0,
    available: typeof stats.available === 'number' ? stats.available : 0,
    lowStock: typeof stats.lowStock === 'number' ? stats.lowStock : 0,
    outOfStock: typeof stats.outOfStock === 'number' ? stats.outOfStock : 0,
    lowStockProducts,
    totalOrders: typeof orderSummary.totalOrders === 'number' ? orderSummary.totalOrders : 0,
    pendingOrders:
      typeof orderSummary.pendingOrders === 'number' ? orderSummary.pendingOrders : 0,
    completedOrders:
      typeof orderSummary.completedOrders === 'number'
        ? orderSummary.completedOrders
        : 0,
    statusChart,
    totalSales:
      typeof orderSummary.totalSales === 'number' ? orderSummary.totalSales : 0,
    salesByDay,
  };
}

export default { getCustomerDashboard, getManagerDashboard };
