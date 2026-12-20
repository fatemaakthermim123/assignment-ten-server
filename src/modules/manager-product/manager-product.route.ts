import { Router } from 'express';
import { verifyToken } from '../../middleware/verifyToken.ts';
import { requireRole } from '../../middleware/requireRole.ts';
import managerProductController from './manager-product.controller.ts';

const managerProductRouter = Router({ caseSensitive: true, strict: true });

managerProductRouter.get(
  '/',
  verifyToken,
  requireRole('manager'),
  managerProductController.listStoreProducts,
);

export default managerProductRouter;
