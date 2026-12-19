import type { SafeUser } from '../modules/user/user.model.ts';

declare module 'express-serve-static-core' {
  interface Request {
    user?: SafeUser;
  }
}

export {};
