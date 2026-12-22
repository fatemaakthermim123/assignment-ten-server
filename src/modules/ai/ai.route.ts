import { Router } from 'express';
import { requireRole } from '../../middleware/requireRole.ts';
import { verifyToken } from '../../middleware/verifyToken.ts';
import aiController from './ai.controller.ts';

const aiRouter = Router({ caseSensitive: true, strict: true });

aiRouter.post('/chat', verifyToken, requireRole('customer'), aiController.chat);

export default aiRouter;
