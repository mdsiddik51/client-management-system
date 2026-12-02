import { betterAuth } from 'better-auth';
import { mongodbAdapter } from 'better-auth/adapters/mongodb';
import { MongoClient } from 'mongodb';
import { config } from '../config/index.js';

let authInstance = null;

const isConfiguredCredential = (value, placeholder) => {
  const trimmed = value?.trim();
  return Boolean(trimmed && trimmed !== placeholder);
};

export const getAuth = () => {
  if (!authInstance) {
    try {
      const client = new MongoClient(config.mongodbUri, {
        serverSelectionTimeoutMS: 3000,
      });
      const db = client.db();

      const hasGoogleOAuth =
        isConfiguredCredential(config.google?.clientId, 'your_google_client_id') &&
        isConfiguredCredential(config.google?.clientSecret, 'your_google_client_secret');

      authInstance = betterAuth({
        database: mongodbAdapter(db),
        secret: config.betterAuthSecret,
        baseURL: config.betterAuthUrl,
        emailAndPassword: {
          enabled: true,
          autoSignIn: true,
        },
        ...(hasGoogleOAuth
          ? {
              socialProviders: {
                google: {
                  clientId: config.google.clientId.trim(),
                  clientSecret: config.google.clientSecret.trim(),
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
        trustedOrigins: Array.from(new Set([config.clientUrl, 'http://localhost:3000'].filter(Boolean))),
      });
    } catch (err) {
      console.warn('[Better Auth Warning] Could not connect Better Auth to MongoDB:', err.message);
    }
  }
  return authInstance;
};
