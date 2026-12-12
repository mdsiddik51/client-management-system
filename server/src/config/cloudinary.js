import { v2 as cloudinary } from 'cloudinary';
import { config } from './index.js';

if (config.cloudinary.enabled) {
  cloudinary.config({
    cloud_name: config.cloudinary.cloudName,
    api_key: config.cloudinary.apiKey,
    api_secret: config.cloudinary.apiSecret,
    secure: true,
  });
}

export const isCloudinaryConfigured = () => config.cloudinary.enabled;

export { cloudinary };
