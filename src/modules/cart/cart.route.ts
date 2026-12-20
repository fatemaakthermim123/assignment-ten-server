import { Router } from 'express';
import { verifyToken } from '../../middleware/verifyToken.ts';
import { requireRole } from '../../middleware/requireRole.ts';
import cartController from './cart.controller.ts';

const cartRouter = Router({ caseSensitive: true, strict: true });

cartRouter.get('/', verifyToken, requireRole('customer'), cartController.getCart);
cartRouter.post('/items', verifyToken, requireRole('customer'), cartController.addItem);
cartRouter.patch(
  '/items/:productId',
  verifyToken,
  requireRole('customer'),
  cartController.updateItemQuantity,
);
cartRouter.delete(
  '/items/:productId',
  verifyToken,
  requireRole('customer'),
  cartController.removeItem,
);
cartRouter.delete('/', verifyToken, requireRole('customer'), cartController.clearCart);

export default cartRouter;
