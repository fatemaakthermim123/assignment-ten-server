import type { Request, Response } from 'express';
import userService from './user.service.ts';
import '../../types/express-user.ts';
async function getMe(req: Request, res: Response): Promise<void> {
  const user = await userService.getMe(req.user!);
  res.json({ success: true, user });
}

async function updateProfile(req: Request, res: Response): Promise<void> {
  const user = await userService.updateProfile(req.user!._id, req.body);
  res.json({ success: true, user });
}

export default { getMe, updateProfile };
