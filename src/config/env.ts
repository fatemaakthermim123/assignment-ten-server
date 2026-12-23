import 'dotenv/config';

type Env = {
  clientOrigin: string;
  port: number;
  imgbbApiKey: string;
  stripeSecretKey: string;
  stripeWebhookSecret: string;
};

const clientOrigin = process.env.CLIENT_ORIGIN;
const imgbbApiKey = process.env.IMGBB_API_KEY;
const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
const stripeWebhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

if (!clientOrigin) {
  throw new Error('Missing required environment variable: CLIENT_ORIGIN');
}

if (!imgbbApiKey) {
  throw new Error('Missing required environment variable: IMGBB_API_KEY');
}

if (!stripeSecretKey) {
  throw new Error('Missing required environment variable: STRIPE_SECRET_KEY');
}

if (!stripeWebhookSecret) {
  throw new Error('Missing required environment variable: STRIPE_WEBHOOK_SECRET');
}

export const env: Env = {
  clientOrigin,
  port: Number(process.env.PORT ?? 5000),
  imgbbApiKey,
  stripeSecretKey,
  stripeWebhookSecret,
};
