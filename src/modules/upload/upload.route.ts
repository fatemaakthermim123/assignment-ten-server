import { Router } from 'express';
import { verifyToken } from '../../middleware/verifyToken.ts';
import uploadController from './upload.controller.ts';

const uploadRouter = Router({ caseSensitive: true, strict: true });

uploadRouter.post('/', verifyToken, uploadController.uploadImage);

export default uploadRouter;
