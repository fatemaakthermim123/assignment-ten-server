import { Router } from 'express';
import { requireRole } from '../../middleware/requireRole.ts';
import { verifyToken } from '../../middleware/verifyToken.ts';
import paymentController from './payment.controller.ts';

const paymentRouter = Router({ caseSensitive: true, strict: true });

paymentRouter.get('/verify', verifyToken, requireRole('customer'), paymentController.verify);
paymentRouter.post('/cancel', verifyToken, requireRole('customer'), paymentController.cancel);

export default paymentRouter;
