import { Router } from 'express';
import categoryController from './category.controller.ts';

const categoryRouter = Router({ caseSensitive: true, strict: true });

categoryRouter.get('/', categoryController.getCategories);

export default categoryRouter;
