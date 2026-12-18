import { Router } from 'express';
import { verifyToken } from '../../middleware/verifyToken.ts';
import userController from './user.controller.ts';

const meRouter = Router({ caseSensitive: true, strict: true });

export const profileRouter = Router({ caseSensitive: true, strict: true });

meRouter.get('/', verifyToken, userController.getMe);

profileRouter.get('/', verifyToken, userController.getMe);
profileRouter.patch('/', verifyToken, userController.updateProfile);

export default meRouter;
