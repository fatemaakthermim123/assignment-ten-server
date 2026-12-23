import express, { type Express, type Request, type Response } from 'express';
import cors from 'cors';
import { env } from './config/env.ts';
import router from './routes/index.ts';
import paymentWebhookRouter from './modules/payment/payment.webhook.ts';
import { errorHandler, notFound } from './middleware/errorHandler.ts';



const app: Express = express();
 

app.use(cors({
  origin: env.clientOrigin,
  allowedHeaders: ['Authorization', 'Content-Type'],
}));

app.use('/api/payments', paymentWebhookRouter);

app.use(express.json({ limit: '3mb' }));

app.get('/', (req: Request, res: Response) => {
  res.json({ message: 'GreenBasket API running' });
});
  

app.use('/api', router);

app.use(notFound);
app.use(errorHandler);

export default app;
