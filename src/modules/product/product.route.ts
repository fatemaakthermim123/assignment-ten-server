import { Router } from 'express';
import productController from './product.controller.ts';

const productRouter = Router({ caseSensitive: true, strict: true });

productRouter.get('/featured', productController.getFeatured);
productRouter.get('/offers', productController.getOffers);
productRouter.get('/', productController.getProducts);
productRouter.get('/:id', productController.getProductById);

export default productRouter;
