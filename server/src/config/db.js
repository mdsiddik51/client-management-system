import mongoose from 'mongoose';
import { config } from './index.js';
import { logger } from '../utils/logger.js';

let listenersRegistered = false;
let connectPromise = null;
let retryTimer = null;

const registerListeners = () => {
  if (listenersRegistered) return;
  listenersRegistered = true;

  mongoose.connection.on('error', (err) => {
    logger.error('[Database] MongoDB connection error:', err.message);
  });

  mongoose.connection.on('disconnected', () => {
    logger.warn('[Database] MongoDB disconnected.');
  });

  mongoose.connection.on('reconnected', () => {
    logger.info('[Database] MongoDB reconnected.');
  });
};

export const connectDB = async () => {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (connectPromise) {
    return connectPromise;
  }

  registerListeners();

  connectPromise = mongoose
    .connect(config.mongodbUri, {
      serverSelectionTimeoutMS: 15000,
      maxPoolSize: 10,
    })
    .then((conn) => {
      if (retryTimer) {
        clearTimeout(retryTimer);
        retryTimer = null;
      }
      logger.info(`[Database] MongoDB connected: ${conn.connection.host}`);
      return conn.connection;
    })
    .catch((error) => {
      logger.warn(`[Database] MongoDB connection failed: ${error.message}`);
      if (!process.env.VERCEL && !retryTimer) {
        logger.warn('[Database] Retrying MongoDB connection in 5s...');
        retryTimer = setTimeout(() => {
          retryTimer = null;
          connectDB().catch(() => {});
        }, 5000);
        retryTimer.unref();
      }
      return null;
    })
    .finally(() => {
      connectPromise = null;
    });

  return connectPromise;
};

export const disconnectDB = async () => {
  if (retryTimer) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close();
    logger.info('[Database] MongoDB connection closed.');
  }
};

export const getDBStatus = () => ({
  isConnected: mongoose.connection.readyState === 1,
  readyState: mongoose.connection.readyState,
  host: mongoose.connection.host || 'none',
});
