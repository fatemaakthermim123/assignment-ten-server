import { Router } from 'express';
import { requireRole } from '../../middleware/requireRole.ts';
import { verifyToken } from '../../middleware/verifyToken.ts';
import checkoutController from './checkout.controller.ts';

const checkoutRouter = Router({ caseSensitive: true, strict: true });

checkoutRouter.post('/', verifyToken, requireRole('customer'), checkoutController.createCheckout);

export default checkoutRouter;
