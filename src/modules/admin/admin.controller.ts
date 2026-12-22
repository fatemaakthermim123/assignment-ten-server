import type { Request, Response } from 'express';
import { HttpError } from '../../lib/httpError.ts';
import '../../types/express-user.ts';
import adminService from './admin.service.ts';

async function getAdminDashboard(req: Request, res: Response): Promise<void> {
  const userId = req.user?._id;
  if (!userId) {
    throw new HttpError(401, 'Unauthorized');
  }
  const dashboard = await adminService.getAdminDashboard();
  res.json({ success: true, ...dashboard });
}

export default { getAdminDashboard };
