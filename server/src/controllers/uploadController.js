import { Readable } from 'stream';
import { cloudinary, isCloudinaryConfigured } from '../config/cloudinary.js';
import { successResponse, errorResponse } from '../utils/response.js';

/**
 * POST /api/upload/image
 * Expects req.file to be populated by multer memoryStorage uploadSingle.
 */
export const uploadImage = async (req, res, next) => {
  try {
    if (!isCloudinaryConfigured()) {
      return errorResponse(
        res,
        'Cloudinary service is not configured. Please provide CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in server/.env',
        503
      );
    }

    if (!req.file) {
      return errorResponse(res, 'No file provided', 400);
    }

    const { buffer } = req.file;

    const result = await new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        { resource_type: 'image', folder: 'cms' },
        (error, result) => {
          if (error) return reject(error);
          resolve(result);
        }
      );
      Readable.from(buffer).pipe(uploadStream);
    });

    return successResponse(
      res,
      { url: result.secure_url, publicId: result.public_id },
      'Image uploaded successfully',
      201
    );
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/upload/attachment
 * Uploads general project request attachments (images, PDFs, docs, archives).
 */
export const uploadAttachment = async (req, res, next) => {
  try {
    if (!isCloudinaryConfigured()) {
      return errorResponse(
        res,
        'File upload storage is not configured in this environment.',
        503
      );
    }

    if (!req.file) {
      return errorResponse(res, 'No file provided', 400);
    }

    const { buffer, originalname, mimetype, size } = req.file;
    const resourceType = mimetype.startsWith('image/') ? 'image' : 'raw';

    const result = await new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          resource_type: resourceType,
          folder: 'cms/project-requests',
          use_filename: true,
          unique_filename: true,
        },
        (error, result) => {
          if (error) return reject(error);
          resolve(result);
        }
      );
      Readable.from(buffer).pipe(uploadStream);
    });

    return successResponse(
      res,
      {
        name: originalname,
        url: result.secure_url,
        publicId: result.public_id,
        mimeType: mimetype,
        size,
      },
      'Attachment uploaded successfully',
      201
    );
  } catch (err) {
    next(err);
  }
};
