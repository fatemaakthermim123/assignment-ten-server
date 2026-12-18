import type { NextFunction, Request, Response } from 'express';
import { HttpError } from '../lib/httpError.ts';

type ErrorBody = {
  success: false;
  message: string;
  code?: string;
};

export function notFound(_req: Request, res: Response): void {
  res.status(404).json({ success: false, message: 'Route not found' });
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof HttpError) {
    const body: ErrorBody = { success: false, message: err.message };
    if (err.code) {
      body.code = err.code;
    }
    res.status(err.status).json(body);
    return;
  }

  console.error(err);
  res.status(500).json({ success: false, message: 'Something went wrong' });
}
