import { Router } from 'express';
import productController from './product.controller.ts';

const productRouter = Router({ caseSensitive: true, strict: true });

productRouter.get('/', productController.getProducts);

export default productRouter;
