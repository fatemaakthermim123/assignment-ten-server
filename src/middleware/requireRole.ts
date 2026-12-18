import type { NextFunction, Request, Response } from 'express';
import { HttpError } from '../lib/httpError.ts';
import type { User } from '../modules/user/user.model.ts';

export function requireRole(...roles: User['role'][]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user || !roles.includes(req.user.role)) {
      throw new HttpError(403, 'Access denied');
    }
    next();
  };
}
