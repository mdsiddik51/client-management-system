import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { toNodeHandler } from 'better-auth/node';
import { getAuth } from './lib/betterAuth.js';
import { config, validateConfig } from './config/index.js';
import { connectDB, disconnectDB } from './config/db.js';
import { setupRoutes } from './routes/index.js';
import errorHandler from './middleware/errorHandler.js';
import { logger } from './utils/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const publicDir = path.resolve(__dirname, '../public');
const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);

// Validate required environment variables before initializing services
let startupWarnings = [];
try {
  const result = validateConfig();
  startupWarnings = result.warnings;
} catch (err) {
  logger.error(err.message);
  if (!isServerless) {
    process.exit(1);
  }
  throw err;
}

for (const warning of startupWarnings) {
  logger.warn(`[Config] ${warning}`);
}

const app = express();

if (config.isProduction || isServerless) {
  app.set('trust proxy', 1);
}

// Security & logging
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);
app.use(
  cors({
    origin(origin, callback) {
      // Allow non-browser / same-origin requests without an Origin header
      if (!origin) {
        return callback(null, true);
      }
      const normalized = origin.replace(/\/+$/, '');
      if (config.cors.allowedOrigins.includes(normalized)) {
        return callback(null, true);
      }
      const corsError = new Error(`Origin not allowed by CORS: ${origin}`);
      corsError.statusCode = 403;
      return callback(corsError);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);
app.use(morgan(config.isProduction ? 'combined' : 'dev'));
app.use(cookieParser());

// Static backend assets (favicon.ico, favicon.svg)
app.use(express.static(publicDir, { maxAge: config.isProduction ? '7d' : 0 }));

// Rate limiting on /api/
const apiLimiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.max,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many requests from this IP, please try again later.',
  },
});
app.use('/api/', apiLimiter);

// Ensure MongoDB connection is established on serverless cold starts before auth/API routes
app.use(async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    next(err);
  }
});

// Better Auth MUST be mounted BEFORE express.json() / express.urlencoded()
// to prevent the body-parser from consuming the incoming request stream
app.all('/api/auth/*', (req, res) => {
  const auth = getAuth();
  if (!auth) {
    return res.status(503).json({
      success: false,
      message: 'Auth service unavailable – MongoDB is not connected yet.',
    });
  }
  return toNodeHandler(auth)(req, res);
});

// Body parsers (for custom REST application routes)
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Routes (includes landing page, health check, and all feature routes)
setupRoutes(app);

// 404 fallback for unmatched routes
app.use((req, res) => {
  return res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
});

// Global error handler (must be last)
app.use(errorHandler);

// Start persistent HTTP server only when running outside serverless environments
if (!isServerless) {
  let serverInstance = null;

  const shutdown = async (signal) => {
    logger.info(`${signal} received. Shutting down gracefully...`);
    if (serverInstance) {
      serverInstance.close(async () => {
        await disconnectDB();
        process.exit(0);
      });
    } else {
      await disconnectDB();
      process.exit(0);
    }
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  const start = async () => {
    try {
      await connectDB();
      serverInstance = app.listen(config.port, () => {
        logger.info(`Server running on port ${config.port} in ${config.nodeEnv} mode`);
        logger.info(`Allowed CORS origins: ${config.cors.allowedOrigins.join(', ') || 'none'}`);
      });
    } catch (err) {
      logger.error('Failed to start server:', err.message);
      process.exit(1);
    }
  };

  start();
}

export default app;
