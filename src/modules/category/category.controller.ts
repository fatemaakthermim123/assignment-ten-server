import type { Request, Response } from 'express';
import categoryService from './category.service.ts';

async function getCategories(_req: Request, res: Response): Promise<void> {
  const items = await categoryService.listCategories();
  res.json({ success: true, items });
}

export default { getCategories };
