import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const BACKEND_ROOT = path.resolve(__dirname, '..', '..');
export const DATA_DIR = path.resolve(BACKEND_ROOT, 'data');
export const DB_FILE = process.env.SAMS_DB_FILE || path.join(DATA_DIR, 'sams_erp.db');
export const LEGACY_AUTH_USERS_FILE = path.join(DATA_DIR, 'auth_users.json');
export const BIM_STORE_FILE = path.join(DATA_DIR, 'bim_store.json');

export const ENV = {
  PORT: Number(process.env.PORT) || 5000,
  NODE_ENV: process.env.NODE_ENV || 'development',
  CORS_ORIGIN: process.env.CORS_ORIGIN || process.env.FRONTEND_URL || 'http://localhost:5173',
  APP_URL: process.env.APP_URL || '',
  GEMINI_API_KEY: process.env.GEMINI_API_KEY || '',
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID || '',
  GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET || '',
  GOOGLE_MAPS_API_KEY:
    (process.env.GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY || '').trim(),
  SAMS_AUTH_SECRET: (process.env.SAMS_AUTH_SECRET || '').trim(),
  SUPER_ADMIN_SETUP_CODE: (process.env.SUPER_ADMIN_SETUP_CODE || '').trim(),
  SMTP_HOST: (process.env.SMTP_HOST || '').trim(),
  SMTP_PORT: Number(process.env.SMTP_PORT || 587),
  SMTP_USER: (process.env.SMTP_USER || '').trim(),
  SMTP_PASS: process.env.SMTP_PASS || '',
  SMTP_FROM: (process.env.SMTP_FROM || '').trim(),
  RESEND_API_KEY: (process.env.RESEND_API_KEY || '').trim(),
};
