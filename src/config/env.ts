import 'dotenv/config';

type Env = {
  clientOrigin: string;
  port: number;
  imgbbApiKey: string;
};

const clientOrigin = process.env.CLIENT_ORIGIN;
const imgbbApiKey = process.env.IMGBB_API_KEY;

if (!clientOrigin) {
  throw new Error('Missing required environment variable: CLIENT_ORIGIN');
}

if (!imgbbApiKey) {
  throw new Error('Missing required environment variable: IMGBB_API_KEY');
}

export const env: Env = {
  clientOrigin,
  port: Number(process.env.PORT ?? 5000),
  imgbbApiKey,
};
