import { Router } from 'express';
import { verifyToken } from '../../middleware/verifyToken.ts';
import { requireRole } from '../../middleware/requireRole.ts';
import uploadController from './upload.controller.ts';

const uploadRouter = Router({ caseSensitive: true, strict: true });

uploadRouter.post('/', verifyToken, requireRole('manager'), uploadController.uploadImage);

export default uploadRouter;
