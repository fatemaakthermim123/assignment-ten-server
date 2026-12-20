import { ObjectId } from 'mongodb';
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

type SeedProduct = {
  name: string;
  description: string;
  image: string;
  categoryId: ObjectId;
  storeId: ObjectId;
  price: number;
  discountPrice: number | null;
  unit: string;
  stock: number;
  lowStockThreshold: number;
  status: string;
  createdAt: Date;
  updatedAt: Date;
};

const STORE_ID = '6b260ec99f5f9703ede4450f';
const LOW_STOCK_THRESHOLD = 5;

const seedProducts = [
  {
    name: 'chips',
    description:
      "Chips are a popular and delicious snack. They are crispy, crunchy, and available in different flavors. Chips are perfect for enjoying during leisure time or sharing with friends and family.",
    categoryId: '6b266612e70dd487fb44a341',
    unit: 'pack',
    price: 30,
    discountPrice: null,
    stock: 150,
    image: 'https://i.ibb.co.com/MDJhCPtv/snacks.jpg',
  },
  {
    name: 'chicken',
    description:
      "Chicken is a nutritious food rich in high-quality protein. It helps build and repair muscles and supports overall health. It also contains essential vitamins and minerals.",
    categoryId: '6b266612e70dd487fb44a33f',
    unit: 'kg',
    price: 220,
    discountPrice: null,
    stock: 100,
    image: 'https://i.ibb.co.com/ycbc2x5T/meat-fish.jpg',
  },
  {
    name: 'dishwash liquid',
    description:
      "Dishwashing liquid is an essential household cleaning product used to remove grease, oil, and food stains from dishes. It helps keep plates, glasses, and kitchen utensils clean and hygienic.",
    categoryId: '6b266613e70dd487fb44a343',
    unit: 'piece',
    price: 120,
    discountPrice: null,
    stock: 80,
    image: 'https://i.ibb.co.com/7d57SHVR/household.jpg',
  },
  {
    name: 'rice',
    description:
      "Rice is a staple food and an important source of carbohydrates. It provides energy for daily activities and can be served with vegetables, meat, fish, and many other dishes.",
    categoryId: '6b266612e70dd487fb44a340',
    unit: 'kg',
    price: 70,
    discountPrice: null,
    stock: 200,
    image: 'https://i.ibb.co.com/v6j7Hmf5/grains-staples.jpg',
  },
  {
    name: 'orange juice',
    description:
      "Orange juice is a refreshing beverage rich in vitamin C. It supports the immune system and provides antioxidants that help protect the body's cells.",
    categoryId: '6b266613e70dd487fb44a342',
    unit: 'litre',
    price: 80,
    discountPrice: null,
    stock: 100,
    image: 'https://i.ibb.co.com/20qFrmXr/beverages.jpg',
  },
  {
    name: 'banana',
    description:
      "Bananas are nutritious fruits rich in potassium, fiber, and vitamin B6. They support heart health, digestion, and normal muscle function.",
    categoryId: '6b266612e70dd487fb44a33d',
    unit: 'dozen',
    price: 60,
    discountPrice: null,
    stock: 120,
    image: 'https://i.ibb.co.com/KpWpbLw5/fruits.jpg',
  },
  {
    name: 'soft drink',
    description:
      "Soft drinks are popular carbonated beverages enjoyed for their refreshing taste and variety of flavors. They are commonly served chilled with meals and snacks.",
    categoryId: '6b266613e70dd487fb44a342',
    unit: 'litre',
    price: 40,
    discountPrice: null,
    stock: 100,
    image: 'https://i.ibb.co.com/yBBg6mpM/beverage.jpg',
  },
];

const stores = database.collection<{ _id: ObjectId }>('stores');
const store = await stores.findOne({ _id: new ObjectId(STORE_ID) });

if (!store) {
  console.log('Store not found, skipping products');
} else {
  const products = database.collection<SeedProduct>('products');
  const storeId = new ObjectId(STORE_ID);
  let productsInserted = 0;
  let productsSkipped = 0;

  for (const product of seedProducts) {
    const existingProduct = await products.findOne({ name: product.name, storeId });
    if (existingProduct) {
      await products.updateOne(
        { _id: existingProduct._id },
        { $set: { description: product.description } },
      );
      productsSkipped += 1;
      continue;
    }

    const now = new Date();
    await products.insertOne({
      name: product.name,
      description: product.description,
      image: product.image,
      categoryId: new ObjectId(product.categoryId),
      storeId,
      price: product.price,
      discountPrice: product.discountPrice,
      unit: product.unit,
      stock: product.stock,
      lowStockThreshold: LOW_STOCK_THRESHOLD,
      status: 'active',
      createdAt: now,
      updatedAt: now,
    });
    productsInserted += 1;
  }

  console.log(`Products inserted: ${productsInserted}`);
  console.log(`Products skipped: ${productsSkipped}`);
}

process.exit(0);
