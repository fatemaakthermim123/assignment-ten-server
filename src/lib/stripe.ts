import Stripe from 'stripe';

import { env } from '../config/env.ts';

export const stripe = new Stripe(env.stripeSecretKey);
