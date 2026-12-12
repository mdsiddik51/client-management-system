import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverRoot = path.resolve(__dirname, '../..');

dotenv.config({ path: path.join(serverRoot, '.env') });

const PLACEHOLDER_VALUES = new Set([
  '',
  'your_google_client_id',
  'your_google_client_secret',
  'your_cloudinary_cloud_name',
  'your_cloudinary_api_key',
  'your_cloudinary_api_secret',
  'development_secret_key_minimum_32_characters_random',
  'fallback_development_secret_key_32_chars_min',
  'change_me_to_a_secure_random_32_char_secret',
]);

const isPlaceholderOrEmpty = (value) => {
  const trimmed = String(value || '').trim();
  return !trimmed || PLACEHOLDER_VALUES.has(trimmed);
};

const normalizeUrl = (value) => String(value || '').trim().replace(/\/+$/, '');

const isValidHttpUrl = (value) => {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

const parseOrigins = (...sources) => {
  const origins = new Set();
  for (const source of sources) {
    if (!source) continue;
    for (const part of String(source).split(',')) {
      const normalized = normalizeUrl(part);
      if (normalized && isValidHttpUrl(normalized)) {
        origins.add(normalized);
      }
    }
  }
  return Array.from(origins);
};

const nodeEnv = (process.env.NODE_ENV || 'development').trim();
const isProduction = nodeEnv === 'production';
const port = Number.parseInt(process.env.PORT || '5000', 10);

const clientUrl = normalizeUrl(
  process.env.CLIENT_URL || (isProduction ? '' : 'http://localhost:3000')
);
const betterAuthUrl = normalizeUrl(
  process.env.BETTER_AUTH_URL || (isProduction ? '' : `http://localhost:${Number.isFinite(port) ? port : 5000}`)
);
const allowedOrigins = parseOrigins(clientUrl, process.env.CORS_ORIGINS);

const googleClientId = String(process.env.GOOGLE_CLIENT_ID || '').trim();
const googleClientSecret = String(process.env.GOOGLE_CLIENT_SECRET || '').trim();
const googleEnabled =
  !isPlaceholderOrEmpty(googleClientId) && !isPlaceholderOrEmpty(googleClientSecret);

const cloudinaryCloudName = String(process.env.CLOUDINARY_CLOUD_NAME || '').trim();
const cloudinaryApiKey = String(process.env.CLOUDINARY_API_KEY || '').trim();
const cloudinaryApiSecret = String(process.env.CLOUDINARY_API_SECRET || '').trim();
const cloudinaryEnabled =
  !isPlaceholderOrEmpty(cloudinaryCloudName) &&
  !isPlaceholderOrEmpty(cloudinaryApiKey) &&
  !isPlaceholderOrEmpty(cloudinaryApiSecret);

const cookieSecure = isProduction || betterAuthUrl.startsWith('https://');
const inferSameSite = () => {
  const explicit = String(process.env.COOKIE_SAME_SITE || '').trim().toLowerCase();
  if (explicit === 'lax' || explicit === 'strict' || explicit === 'none') {
    return explicit;
  }
  if (cookieSecure && clientUrl && betterAuthUrl) {
    try {
      const clientHost = new URL(clientUrl).hostname;
      const authHost = new URL(betterAuthUrl).hostname;
      if (clientHost !== authHost) {
        return 'none';
      }
    } catch {
      // Fallback below
    }
  }
  return 'lax';
};

const rateLimitWindowMs = Number.parseInt(process.env.RATE_LIMIT_WINDOW_MS || '', 10);
const rateLimitMax = Number.parseInt(process.env.RATE_LIMIT_MAX || '', 10);

export const config = {
  port: Number.isFinite(port) ? port : 5000,
  nodeEnv,
  isProduction,
  clientUrl,
  mongodbUri: String(process.env.MONGODB_URI || '').trim(),
  betterAuthSecret: String(process.env.BETTER_AUTH_SECRET || '').trim(),
  betterAuthUrl,
  cors: {
    allowedOrigins,
  },
  cookies: {
    secure: cookieSecure,
    sameSite: inferSameSite(),
  },
  rateLimit: {
    windowMs: Number.isFinite(rateLimitWindowMs) && rateLimitWindowMs > 0 ? rateLimitWindowMs : 15 * 60 * 1000,
    max: Number.isFinite(rateLimitMax) && rateLimitMax > 0 ? rateLimitMax : 1000,
  },
  upload: {
    maxFileSizeBytes: 5 * 1024 * 1024,
  },
  google: {
    clientId: googleClientId,
    clientSecret: googleClientSecret,
    enabled: googleEnabled,
  },
  cloudinary: {
    cloudName: cloudinaryCloudName,
    apiKey: cloudinaryApiKey,
    apiSecret: cloudinaryApiSecret,
    enabled: cloudinaryEnabled,
  },
};

/**
 * Validates required environment variables at startup and returns non-fatal warnings
 * for optional integrations (Google OAuth, Cloudinary).
 */
export function validateConfig() {
  const errors = [];
  const warnings = [];

  if (!Number.isInteger(config.port) || config.port < 1 || config.port > 65535) {
    errors.push('PORT must be a valid TCP port number between 1 and 65535.');
  }

  if (!config.mongodbUri) {
    errors.push('MONGODB_URI is required (set it in server/.env; see server/.env.example).');
  } else if (!/^mongodb(\+srv)?:\/\//.test(config.mongodbUri)) {
    errors.push('MONGODB_URI must begin with "mongodb://" or "mongodb+srv://".');
  }

  if (!config.betterAuthSecret) {
    errors.push('BETTER_AUTH_SECRET is required (minimum 32 random characters).');
  } else if (config.betterAuthSecret.length < 32) {
    errors.push('BETTER_AUTH_SECRET must be at least 32 characters long.');
  } else if (config.isProduction && isPlaceholderOrEmpty(config.betterAuthSecret)) {
    errors.push('BETTER_AUTH_SECRET cannot use a placeholder or example secret in production.');
  }

  if (!config.clientUrl || !isValidHttpUrl(config.clientUrl)) {
    errors.push(
      config.isProduction
        ? 'CLIENT_URL is required in production and must be a valid http(s) URL.'
        : 'CLIENT_URL must be a valid http(s) URL.'
    );
  }

  if (!config.betterAuthUrl || !isValidHttpUrl(config.betterAuthUrl)) {
    errors.push(
      config.isProduction
        ? 'BETTER_AUTH_URL is required in production and must be a valid http(s) URL.'
        : 'BETTER_AUTH_URL must be a valid http(s) URL.'
    );
  }

  if (config.cookies.sameSite === 'none' && !config.cookies.secure) {
    errors.push('COOKIE_SAME_SITE=none requires HTTPS (BETTER_AUTH_URL starting with https://).');
  }

  const hasPartialGoogle =
    (!isPlaceholderOrEmpty(googleClientId) || !isPlaceholderOrEmpty(googleClientSecret)) &&
    !googleEnabled;
  if (hasPartialGoogle) {
    warnings.push('Google OAuth is partially configured; set both GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to enable it.');
  }

  const cloudinarySetCount = [cloudinaryCloudName, cloudinaryApiKey, cloudinaryApiSecret].filter(
    (v) => !isPlaceholderOrEmpty(v)
  ).length;
  if (cloudinarySetCount > 0 && cloudinarySetCount < 3) {
    warnings.push(
      'Cloudinary is partially configured; set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET to enable uploads.'
    );
  }

  if (errors.length > 0) {
    const formatted = errors.map((msg) => `  - ${msg}`).join('\n');
    throw new Error(`Invalid server environment configuration:\n${formatted}`);
  }

  return { warnings };
}
