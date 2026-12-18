import { database } from './config/db.ts';

type Category = {
  name: string;
  slug: string;
  image: string;
  createdAt: string;
};

const seedCategories: Array<{ name: string; slug: string }> = [
  { name: 'Vegetables', slug: 'vegetables' },
  { name: 'Fruits', slug: 'fruits' },
  { name: 'Dairy & Eggs', slug: 'dairy-eggs' },
  { name: 'Meat & Fish', slug: 'meat-fish' },
  { name: 'Grains & Staples', slug: 'grains-staples' },
  { name: 'Snacks', slug: 'snacks' },
  { name: 'Beverages', slug: 'beverages' },
  { name: 'Household', slug: 'household' },
];

const categories = database.collection<Category>('categories');

await categories.createIndex({ slug: 1 }, { unique: true });

const existing = await categories
  .find({ slug: { $in: seedCategories.map((category) => category.slug) } })
  .toArray();
const existingSlugs = new Set(existing.map((category) => category.slug));

const inserted: string[] = [];
const skipped: string[] = [];

for (const category of seedCategories) {
  if (existingSlugs.has(category.slug)) {
    skipped.push(category.slug);
    continue;
  }

  await categories.insertOne({
    name: category.name,
    slug: category.slug,
    image: '',
    createdAt: new Date().toISOString(),
  });
  inserted.push(category.slug);
}

console.log('Ensured unique index on categories.slug');
console.log(`Inserted (${inserted.length}): ${inserted.join(', ') || 'none'}`);
console.log(`Skipped existing (${skipped.length}): ${skipped.join(', ') || 'none'}`);

process.exit(0);
