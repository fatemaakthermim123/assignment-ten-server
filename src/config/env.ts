import 'dotenv/config';

type Env = {
  clientOrigin: string;
  port: number;
};

const clientOrigin = process.env.CLIENT_ORIGIN;

if (!clientOrigin) {
  throw new Error('Missing required environment variable: CLIENT_ORIGIN');
}

export const env: Env = {
  clientOrigin,
  port: Number(process.env.PORT ?? 5000),
};
