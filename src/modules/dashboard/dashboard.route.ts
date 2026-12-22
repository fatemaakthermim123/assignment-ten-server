import { Router } from 'express';
import { requireRole } from '../../middleware/requireRole.ts';
import { verifyToken } from '../../middleware/verifyToken.ts';
import dashboardController from './dashboard.controller.ts';

const customerDashboardRouter = Router({ caseSensitive: true, strict: true });

customerDashboardRouter.get(
  '/',
  verifyToken,
  requireRole('customer'),
  dashboardController.getCustomerDashboard,
);

const managerDashboardRouter = Router({ caseSensitive: true, strict: true });

managerDashboardRouter.get(
  '/',
  verifyToken,
  requireRole('manager'),
  dashboardController.getManagerDashboard,
);

export { customerDashboardRouter, managerDashboardRouter };
