import { betterAuth } from 'better-auth';
import { mongodbAdapter } from 'better-auth/adapters/mongodb';
import { MongoClient } from 'mongodb';
import mongoose from 'mongoose';
import { config } from '../config/index.js';
import { logger } from '../utils/logger.js';

let authInstance = null;

export const getAuth = () => {
  if (!authInstance) {
    try {
      const client =
        mongoose.connection.readyState === 1
          ? mongoose.connection.getClient()
          : new MongoClient(config.mongodbUri, {
              serverSelectionTimeoutMS: 10000,
              maxPoolSize: 10,
            });
      const db = client.db();

      authInstance = betterAuth({
        database: mongodbAdapter(db),
        secret: config.betterAuthSecret,
        baseURL: config.betterAuthUrl,
        emailAndPassword: {
          enabled: true,
          autoSignIn: true,
        },
        ...(config.google.enabled
          ? {
              socialProviders: {
                google: {
                  clientId: config.google.clientId,
                  clientSecret: config.google.clientSecret,
                  prompt: 'select_account',
                },
              },
            }
          : {}),
        account: {
          accountLinking: {
            enabled: true,
            trustedProviders: ['google'],
          },
        },
        onAPIError: {
          errorURL: `${config.clientUrl}/login`,
        },
        advanced: {
          useSecureCookies: config.cookies.secure,
          defaultCookieAttributes: {
            httpOnly: true,
            secure: config.cookies.secure,
            sameSite: config.cookies.sameSite,
            path: '/',
          },
        },
        user: {
          additionalFields: {
            role: {
              type: 'string',
              defaultValue: 'CLIENT',
              input: false, // Never trust role from frontend request
            },
            clientId: {
              type: 'string',
              required: false,
              input: false,
            },
            phone: {
              type: 'string',
              required: false,
            },
            jobTitle: {
              type: 'string',
              required: false,
            },
            department: {
              type: 'string',
              required: false,
            },
          },
        },
        trustedOrigins: config.cors.allowedOrigins,
      });
    } catch (err) {
      logger.warn('[Better Auth] Could not initialize Better Auth with MongoDB:', err.message);
    }
  }
  return authInstance;
};
