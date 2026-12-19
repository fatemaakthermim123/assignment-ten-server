import { categoryCollection, type Category } from './category.model.ts';

async function listCategories(): Promise<Category[]> {
  return categoryCollection.find().sort({ name: 1 }).toArray();
}

export default { listCategories };
