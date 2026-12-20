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

managerProductRouter.post(
  '/',
  verifyToken,
  requireRole('manager'),
  managerProductController.createProduct,
);

managerProductRouter.get(
  '/:id',
  verifyToken,
  requireRole('manager'),
  managerProductController.getStoreProduct,
);

managerProductRouter.patch(
  '/:id',
  verifyToken,
  requireRole('manager'),
  managerProductController.updateStoreProduct,
);

managerProductRouter.delete(
  '/:id',
  verifyToken,
  requireRole('manager'),
  managerProductController.deleteStoreProduct,
);

export default managerProductRouter;
