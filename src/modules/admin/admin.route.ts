import { Router } from 'express';
import { requireRole } from '../../middleware/requireRole.ts';
import { verifyToken } from '../../middleware/verifyToken.ts';
import adminController from './admin.controller.ts';

const adminRouter = Router({ caseSensitive: true, strict: true });

adminRouter.get(
  '/dashboard',
  verifyToken,
  requireRole('admin'),
  adminController.getAdminDashboard,
);
adminRouter.get(
  '/managers',
  verifyToken,
  requireRole('admin'),
  adminController.getManagers,
);
adminRouter.patch(
  '/managers/:id/status',
  verifyToken,
  requireRole('admin'),
  adminController.patchManagerStatus,
);
adminRouter.get(
  '/transactions',
  verifyToken,
  requireRole('admin'),
  adminController.getTransactions,
);

export default adminRouter;
