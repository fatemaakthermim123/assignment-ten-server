import { GoogleGenAI } from '@google/genai';
import type { Document, ObjectId } from 'mongodb';
import { GEMINI_MODEL } from '../../config/constants.ts';
import { HttpError } from '../../lib/httpError.ts';
import { productCollection, type Product } from '../product/product.model.ts';

export type AiProduct = {
  _id: Product['_id'];
  name: string;
  categoryName: string;
  unit: string;
  price: number;
  discountPrice: number;
  stock: number;
  storeName: string;
};

export type ChatInput = {
  message: string;
  history: unknown[];
  userId: ObjectId;
};

type AggregatedProduct = Product & {
  category: { _id: Product['categoryId']; name: string };
  store: { _id: Product['storeId']; name: string; status: string };
};

const MAX_PRODUCTS = 20;
const STOP_WORDS = new Set([
  'about', 'all', 'and', 'any', 'are', 'as', 'at', 'be', 'been', 'best', 'better',
  'buy', 'can', 'cheap', 'could', 'do', 'does', 'find', 'for', 'from', 'get',
  'give', 'good', 'have', 'how', 'i', 'if', 'im', 'in', 'is', 'it', 'its', 'like',
  'look', 'looking', 'me', 'my', 'need', 'of', 'on', 'or', 'order', 'our', 'please',
  'price', 'product', 'products', 'purchase', 'recommend', 'show', 'some',
  'something', 'store', 'stores', 'suggest', 'tell', 'that', 'the',
  'their', 'them', 'these', 'they', 'this', 'those', 'to', 'want', 'was', 'we',
  'were', 'what', 'when', 'where', 'which', 'who', 'with', 'would', 'you', 'your',
]);

function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function extractMainWords(message: string): string[] {
  return (message.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter(
    (word) => word.length >= 3 && !STOP_WORDS.has(word),
  );
}

function toAiProduct(product: AggregatedProduct): AiProduct {
  return {
    _id: product._id,
    name: product.name,
    categoryName: product.category.name,
    unit: product.unit,
    price: product.price,
    discountPrice: product.discountPrice,
    stock: product.stock,
    storeName: product.store.name,
  };
}

function buildBaseStages(): Document[] {
  return [
    {
      $lookup: {
        from: 'categories',
        localField: 'categoryId',
        foreignField: '_id',
        as: 'category',
      },
    },
    {
      $lookup: {
        from: 'stores',
        localField: 'storeId',
        foreignField: '_id',
        as: 'store',
      },
    },
    { $unwind: '$category' },
    { $unwind: '$store' },
    { $match: { 'store.status': 'active' } },
  ];
}

async function findMatchingProducts(pattern: string | null): Promise<AiProduct[]> {
  const stages: Document[] = buildBaseStages();

  if (pattern) {
    stages.push({
      $match: {
        $or: [
          { name: { $regex: pattern, $options: 'i' } },
          { 'category.name': { $regex: pattern, $options: 'i' } },
        ],
      },
    });
  } else {
    stages.push({ $match: { stock: { $gt: 0 } } });
  }

  stages.push({ $sort: { createdAt: -1, _id: -1 } }, { $limit: MAX_PRODUCTS });

  const products = await productCollection.aggregate<AggregatedProduct>(stages).toArray();
  return products.map(toAiProduct);
}

export type ChatResult = {
  reply: string;
  products: AiProduct[];
};

const SYSTEM_PROMPT =
  'You are the GreenBasket grocery assistant. Answer grocery questions, suggest products, ' +
  'suggest alternatives when something is out of stock, create weekly lists and meal-based ' +
  'grocery lists, explain units and quantities (kg, gram, litre, piece, dozen). Recommend ' +
  'ONLY products from the list below. Never invent prices, stock, discounts or stores. ' +
  'Keep answers short. You cannot place orders.';

const UNAVAILABLE_MESSAGE = 'The assistant is temporarily unavailable. Please try again later.';
const RATE_LIMIT_MESSAGE = 'The assistant is busy right now. Please try again in a moment.';
const USER_LIMIT_MESSAGE = 'You have reached the AI limit for this hour. Please try again later.';

const MAX_REQUESTS_PER_HOUR = 20;
const HOUR_MS = 60 * 60 * 1000;
type RateLimitEntry = { count: number; resetAt: number };
const requestCounts = new Map<string, RateLimitEntry>();

function enforceRateLimit(userId: ObjectId): void {
  const now = Date.now();
  const key = userId.toHexString();
  const entry = requestCounts.get(key);

  if (!entry || now >= entry.resetAt) {
    requestCounts.set(key, { count: 1, resetAt: now + HOUR_MS });
    return;
  }

  if (entry.count >= MAX_REQUESTS_PER_HOUR) {
    throw new HttpError(429, USER_LIMIT_MESSAGE);
  }

  entry.count += 1;
}

function buildSystemPrompt(products: AiProduct[]): string {
  const list = products.map((product) =>
    `- ${product.name} (category: ${product.categoryName}, unit: ${product.unit}, ` +
    `price: ${product.price}, discountPrice: ${product.discountPrice}, ` +
    `stock: ${product.stock}, store: ${product.storeName})`,
  );

  return `${SYSTEM_PROMPT}\n\nProducts:\n${list.join('\n')}`;
}

function isQuotaOrRateError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) {
    return false;
  }

  const err = error as { status?: unknown; code?: unknown; message?: unknown };
  if (err.status === 429 || err.code === 429) {
    return true;
  }

  const text = `${typeof err.code === 'string' ? err.code : ''} ${
    typeof err.message === 'string' ? err.message : ''
  }`.toLowerCase();

  return (
    text.includes('429') ||
    text.includes('quota') ||
    text.includes('rate limit') ||
    text.includes('resource_exhausted')
  );
}

async function callGemini(message: string, products: AiProduct[]): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new HttpError(502, UNAVAILABLE_MESSAGE);
  }

  const ai = new GoogleGenAI({ apiKey });
  let reply: string | undefined;

  try {
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      config: { systemInstruction: buildSystemPrompt(products) },
      contents: message,
    });
    reply = response.text?.trim();
  } catch (error) {
    console.error('Gemini error:', error);
    throw isQuotaOrRateError(error)
      ? new HttpError(429, RATE_LIMIT_MESSAGE)
      : new HttpError(502, UNAVAILABLE_MESSAGE);
  }

  if (!reply) {
    throw new HttpError(502, UNAVAILABLE_MESSAGE);
  }

  return reply;
}

async function chat(input: ChatInput): Promise<ChatResult> {
  enforceRateLimit(input.userId);
  const words = extractMainWords(input.message);
  const pattern = words.length > 0 ? words.map(escapeRegex).join('|') : null;
  const matches = await findMatchingProducts(pattern);
  const products = matches.length > 0 ? matches : await findMatchingProducts(null);
  const reply = await callGemini(input.message, products);

  return { reply, products };
}

export default { chat };
