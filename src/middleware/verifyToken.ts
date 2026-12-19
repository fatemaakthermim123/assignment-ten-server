import type { NextFunction, Request, Response } from 'express';
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from 'jose';
import { ObjectId } from 'mongodb';
import { env } from '../config/env.ts';
import { HttpError } from '../lib/httpError.ts';
import { userCollection, type SafeUser } from '../modules/user/user.model.ts';
import '../types/express-user.ts';
const jwks = createRemoteJWKSet(new URL('/api/auth/jwks', env.clientOrigin));

export async function verifyToken(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    throw new HttpError(401, 'Missing or invalid authorization header');
  }

  const token = header.slice(7).trim();
  if (!token) {
    throw new HttpError(401, 'Missing or invalid authorization header');
  }

  let payload: JWTPayload;
  try {
    ({ payload } = await jwtVerify(token, jwks));
  } catch {
    throw new HttpError(401, 'Invalid token');
  }

  const userId = payload.sub ?? (typeof payload.id === 'string' ? payload.id : undefined);
  if (!userId || !ObjectId.isValid(userId)) {
    throw new HttpError(401, 'Invalid token');
  }

  const user = await userCollection.findOne({ _id: new ObjectId(userId) });
  if (!user) {
    throw new HttpError(401, 'User not found');
  }

  if (user.accountStatus === 'inactive') {
    throw new HttpError(403, 'Account is inactive');
  }

  const safeUser: SafeUser = {
    ...user,
    storeId: user.storeId ? new ObjectId(user.storeId) : null,
  };

  req.user = safeUser;
  next();
}
