import { Router } from 'express';
import { requireRole } from '../../middleware/requireRole.ts';
import { verifyToken } from '../../middleware/verifyToken.ts';
import customerOrderController from './customer-order.controller.ts';

const customerOrderRouter = Router({ caseSensitive: true, strict: true });

customerOrderRouter.get(
  '/orders',
  verifyToken,
  requireRole('customer'),
  customerOrderController.getOrders,
);
customerOrderRouter.patch(
  '/orders/:id/cancel',
  verifyToken,
  requireRole('customer'),
  customerOrderController.cancelOrder,
);

export default customerOrderRouter;
