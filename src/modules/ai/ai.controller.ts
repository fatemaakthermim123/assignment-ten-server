import type { Request, Response } from 'express';
import type { ObjectId } from 'mongodb';
import { HttpError } from '../../lib/httpError.ts';
import '../../types/express-user.ts';
import aiService, { type ChatInput } from './ai.service.ts';

const MAX_MESSAGE_LENGTH = 500;
const MAX_HISTORY_ITEMS = 6;

function parseChatInput(body: unknown, userId: ObjectId): ChatInput {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new HttpError(400, 'Invalid request body');
  }

  const { message, history } = body as Record<string, unknown>;
  if (typeof message !== 'string') {
    throw new HttpError(400, 'message is required');
  }

  const trimmed = message.trim();
  if (trimmed.length === 0 || trimmed.length > MAX_MESSAGE_LENGTH) {
    throw new HttpError(400, 'message must be between 1 and 500 characters');
  }

  return {
    message: trimmed,
    history: Array.isArray(history) ? history.slice(-MAX_HISTORY_ITEMS) : [],
    userId,
  };
}

async function chat(req: Request, res: Response): Promise<void> {
  const userId = req.user?._id;
  if (!userId) {
    throw new HttpError(401, 'Unauthorized');
  }

  const input = parseChatInput(req.body, userId);
  const { reply, products } = await aiService.chat(input);
  res.json({ success: true, reply, products });
}

export default { chat };
