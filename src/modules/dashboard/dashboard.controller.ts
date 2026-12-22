import type { Request, Response } from 'express';
import { HttpError } from '../../lib/httpError.ts';
import '../../types/express-user.ts';
import dashboardService from './dashboard.service.ts';

async function getCustomerDashboard(req: Request, res: Response): Promise<void> {
  const userId = req.user?._id;
  if (!userId) {
    throw new HttpError(401, 'Unauthorized');
  }
  const dashboard = await dashboardService.getCustomerDashboard(userId);
  res.json({ success: true, ...dashboard });
}

async function getManagerDashboard(req: Request, res: Response): Promise<void> {
  const storeId = req.user?.storeId ?? null;
  if (!storeId) {
    throw new HttpError(400, 'Store not associated with manager');
  }
  const dashboard = await dashboardService.getManagerDashboard(storeId);
  res.json({ success: true, ...dashboard });
}

export default { getCustomerDashboard, getManagerDashboard };
