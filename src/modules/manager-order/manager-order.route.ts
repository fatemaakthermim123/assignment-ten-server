import { Router } from 'express';
import { requireRole } from '../../middleware/requireRole.ts';
import { verifyToken } from '../../middleware/verifyToken.ts';
import managerOrderController from './manager-order.controller.ts';

const managerOrderRouter = Router({ caseSensitive: true, strict: true });

managerOrderRouter.get('/', verifyToken, requireRole('manager'), managerOrderController.getOrders);
managerOrderRouter.patch(
  '/:id/status',
  verifyToken,
  requireRole('manager'),
  managerOrderController.updateStatus,
);

export default managerOrderRouter;
