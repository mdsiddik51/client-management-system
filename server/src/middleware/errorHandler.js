import { config } from '../config/index.js';
import { logger } from '../utils/logger.js';
import { errorResponse } from '../utils/response.js';

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  logger.error(err.message, {
    path: req.path,
    method: req.method,
    ...(config.isProduction ? {} : { stack: err.stack }),
  });

  // Malformed JSON request body
  if (err.type === 'entity.parse.failed') {
    return errorResponse(res, 'Malformed JSON request body', 400);
  }

  // Mongoose CastError (invalid ObjectId, etc.)
  if (err.name === 'CastError') {
    return errorResponse(res, `Invalid value for field: ${err.path}`, 400);
  }

  // Mongoose ValidationError
  if (err.name === 'ValidationError') {
    const errors = Object.values(err.errors).map((e) => e.message);
    return errorResponse(res, 'Validation failed', 422, errors);
  }

  // MongoDB duplicate key
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || 'field';
    return errorResponse(res, `Duplicate value for ${field}`, 409);
  }

  // Multer upload errors
  if (err.name === 'MulterError') {
    return errorResponse(res, `Upload error: ${err.message}`, 400);
  }

  // Explicit status or generic fallback
  const statusCode = err.statusCode || err.status || 500;
  const message =
    statusCode >= 500 && config.isProduction
      ? 'Internal server error'
      : err.message || 'Internal server error';

  return errorResponse(res, message, statusCode);
};

export default errorHandler;
