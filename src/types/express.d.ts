import type { SafeUser } from '../modules/user/user.model.ts';

declare global {
  namespace Express {
    interface Request {
      user?: SafeUser;
    }
  }
}
