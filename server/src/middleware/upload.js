import multer from 'multer';
import { config } from '../config/index.js';

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
]);

const ALLOWED_ATTACHMENT_MIME_TYPES = new Set([
  ...ALLOWED_IMAGE_MIME_TYPES,
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/plain',
  'text/csv',
  'application/zip',
  'application/x-zip-compressed',
]);

const storage = multer.memoryStorage();

const imageFileFilter = (req, file, cb) => {
  if (ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype)) {
    cb(null, true);
  } else {
    const err = new Error('Only JPEG, PNG, WebP, GIF, and AVIF image files are allowed');
    err.statusCode = 400;
    cb(err, false);
  }
};

const attachmentFileFilter = (req, file, cb) => {
  if (ALLOWED_ATTACHMENT_MIME_TYPES.has(file.mimetype)) {
    cb(null, true);
  } else {
    const err = new Error(
      'Unsupported file type. Allowed: Images, PDF, Word, Excel, PowerPoint, TXT, CSV, ZIP'
    );
    err.statusCode = 400;
    cb(err, false);
  }
};

const upload = multer({
  storage,
  fileFilter: imageFileFilter,
  limits: { fileSize: config.upload.maxFileSizeBytes },
});

const attachmentUpload = multer({
  storage,
  fileFilter: attachmentFileFilter,
  limits: { fileSize: config.upload.maxFileSizeBytes },
});

export const uploadSingle = upload.single('image');
export const uploadAttachmentSingle = attachmentUpload.single('file');
export const uploadAny = upload.any();
