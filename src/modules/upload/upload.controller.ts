import type { Request, Response } from 'express';
import { HttpError } from '../../lib/httpError.ts';
import uploadService from './upload.service.ts';

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const ALLOWED_PREFIXES = [
  'data:image/jpeg;base64,',
  'data:image/png;base64,',
  'data:image/webp;base64,',
] as const;
const BASE64_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/;

async function uploadImage(req: Request, res: Response): Promise<void> {
  const image: unknown = req.body?.image;

  if (typeof image !== 'string') {
    throw new HttpError(400, 'image is required');
  }

  const prefix = ALLOWED_PREFIXES.find((allowed) => image.startsWith(allowed));
  if (!prefix) {
    throw new HttpError(400, 'image must be a JPEG, PNG or WebP base64 data URL');
  }

  const base64 = image.slice(prefix.length);
  if (!BASE64_PATTERN.test(base64)) {
    throw new HttpError(400, 'image contains invalid base64 data');
  }

  if (Buffer.from(base64, 'base64').byteLength > MAX_IMAGE_BYTES) {
    throw new HttpError(400, 'image must be 2 MB or smaller');
  }

  const url = await uploadService.uploadImage(image);
  res.json({ success: true, url });
}

export default { uploadImage };
