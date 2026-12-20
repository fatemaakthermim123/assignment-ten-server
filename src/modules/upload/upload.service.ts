import { env } from '../../config/env.ts';
import { HttpError } from '../../lib/httpError.ts';

const IMGBB_UPLOAD_URL = 'https://api.imgbb.com/1/upload';
const UPLOAD_FAILED = 'Image upload failed';

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)
    : null;
}

async function uploadImage(dataUrl: string): Promise<string> {
  const commaIndex = dataUrl.indexOf(',');
  const base64 = commaIndex === -1 ? dataUrl : dataUrl.slice(commaIndex + 1);

  const body = new URLSearchParams();
  body.set('key', env.imgbbApiKey);
  body.set('image', base64);

  let response: Response;
  try {
    response = await fetch(IMGBB_UPLOAD_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
  } catch {
    throw new HttpError(502, UPLOAD_FAILED);
  }

  if (!response.ok) {
    throw new HttpError(502, UPLOAD_FAILED);
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new HttpError(502, UPLOAD_FAILED);
  }

  const root = asRecord(payload);
  const data = root === null ? null : asRecord(root['data']);
  const url = data?.['url'];

  if (root?.['success'] !== true || typeof url !== 'string' || url === '') {
    throw new HttpError(502, UPLOAD_FAILED);
  }

  return url;
}

export default { uploadImage };
