import { Router } from 'express';
import authenticate from '../middleware/authenticate.js';
import { uploadSingle, uploadAttachmentSingle } from '../middleware/upload.js';
import { uploadImage, uploadAttachment } from '../controllers/uploadController.js';

const router = Router();

router.post('/image', authenticate, uploadSingle, uploadImage);
router.post('/attachment', authenticate, uploadAttachmentSingle, uploadAttachment);

export default router;
