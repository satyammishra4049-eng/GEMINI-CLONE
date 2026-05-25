import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { logger } from '../utils/logger';

const envPaths = [
  path.resolve(process.cwd(), '.env'),
  path.resolve(process.cwd(), 'backend', '.env'),
  path.resolve(__dirname, '../../.env')
];

let loadedEnvPath: string | null = null;
for (const candidate of envPaths) {
  if (fs.existsSync(candidate)) {
    dotenv.config({ path: candidate });
    loadedEnvPath = candidate;
    break;
  }
}

if (!loadedEnvPath) {
  dotenv.config();
}

if (loadedEnvPath) {
  logger.info('✅ Environment loaded', { path: loadedEnvPath });
} else {
  logger.warn('No .env file found. Using process environment variables only.');
}

const isPlaceholder = (value?: string) => {
  if (!value) return true;
  return /<.*>|<db_password>|your_mongo/i.test(value);
};

const normalizePort = (value?: string): number => {
  const port = value ? Number(value) : 5000;
  return Number.isFinite(port) && port > 0 ? port : 5000;
};

const parseBoolean = (value: string | undefined, defaultValue: boolean): boolean => {
  if (value === undefined || value === '') return defaultValue;
  return ['1', 'true', 'yes', 'on'].includes(value.toLowerCase());
};

const parseNumber = (value: string | undefined, fallback: number): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const parseDnsServers = (value?: string): string[] => {
  const raw = value?.trim();
  if (!raw) return ['8.8.8.8', '1.1.1.1', '8.8.4.4'];
  return raw.split(',').map((s) => s.trim()).filter(Boolean);
};

const buildMongoUri = (): string => {
  const direct = process.env.MONGO_URI_DIRECT?.trim();
  if (direct?.startsWith('mongodb://')) {
    return direct;
  }

  const rawUri = process.env.MONGO_URI?.trim();
  if (rawUri && !isPlaceholder(rawUri) && rawUri.startsWith('mongodb')) {
    return rawUri;
  }

  const user = process.env.MONGO_USER?.trim();
  const pass = process.env.MONGO_PASS?.trim();
  const host = process.env.MONGO_HOST?.trim();
  const db = process.env.MONGO_DB?.trim() || 'google-gemani';

  if (user && pass && host) {
    const encodedPass = encodeURIComponent(pass);
    return `mongodb+srv://${user}:${encodedPass}@${host}/${db}?retryWrites=true&w=majority&appName=Cluster0`;
  }

  return rawUri || '';
};

const mongoUri = buildMongoUri();

if (!mongoUri) {
  logger.warn('MONGO_URI is not configured. Database features stay disabled until a valid URI is set.');
} else if (isPlaceholder(mongoUri)) {
  logger.error('MONGO_URI contains a placeholder. Replace it with real Atlas credentials in .env.');
}

const requiredKeys = ['JWT_SECRET', 'FRONTEND_URL'];
const missingKeys = requiredKeys.filter((key) => !process.env[key]);
if (missingKeys.length > 0) {
  logger.error('Missing required environment variables', { missingKeys });
  if (process.env.NODE_ENV === 'production') {
    throw new Error(`Missing required environment variables: ${missingKeys.join(', ')}`);
  }
}

export type Env = {
  NODE_ENV: 'development' | 'production' | 'test';
  MONGO_URI: string;
  MONGO_URI_DIRECT?: string;
  MONGO_USER?: string;
  MONGO_PASS?: string;
  MONGO_HOST?: string;
  MONGO_DB: string;
  MONGO_MAX_RETRIES: number;
  MONGO_MAX_POOL_SIZE: number;
  MONGO_SERVER_SELECTION_TIMEOUT_MS: number;
  MONGO_CONNECT_TIMEOUT_MS: number;
  MONGO_SOCKET_TIMEOUT_MS: number;
  JWT_SECRET: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  GOOGLE_OAUTH_REDIRECT?: string;
  GOOGLE_CALLBACK_URL?: string;
  GEMINI_API_BASE?: string;
  GEMINI_API_KEY?: string;
  GEMINI_MODEL: string;
  MONGO_DEV_MEMORY: boolean;
  FRONTEND_URL: string;
  SMTP_HOST?: string;
  SMTP_USER?: string;
  SMTP_PASS?: string;
  PORT: number;
  FORCE_IPV4: boolean;
  DNS_SERVERS: string[];
};

export const env: Env = {
  NODE_ENV: (process.env.NODE_ENV as Env['NODE_ENV']) || 'development',
  MONGO_URI: mongoUri || '',
  MONGO_URI_DIRECT: process.env.MONGO_URI_DIRECT?.trim(),
  MONGO_USER: process.env.MONGO_USER,
  MONGO_PASS: process.env.MONGO_PASS,
  MONGO_HOST: process.env.MONGO_HOST,
  MONGO_DB: process.env.MONGO_DB?.trim() || 'google-gemani',
  MONGO_MAX_RETRIES: parseNumber(process.env.MONGO_MAX_RETRIES, 5),
  MONGO_MAX_POOL_SIZE: parseNumber(process.env.MONGO_MAX_POOL_SIZE, 20),
  MONGO_SERVER_SELECTION_TIMEOUT_MS: parseNumber(process.env.MONGO_SERVER_SELECTION_TIMEOUT_MS, 15_000),
  MONGO_CONNECT_TIMEOUT_MS: parseNumber(process.env.MONGO_CONNECT_TIMEOUT_MS, 15_000),
  MONGO_SOCKET_TIMEOUT_MS: parseNumber(process.env.MONGO_SOCKET_TIMEOUT_MS, 45_000),
  JWT_SECRET: process.env.JWT_SECRET || '',
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID || '',
  GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET || '',
  GOOGLE_OAUTH_REDIRECT:
    process.env.GOOGLE_OAUTH_REDIRECT || process.env.GOOGLE_CALLBACK_URL || '',
  GOOGLE_CALLBACK_URL: process.env.GOOGLE_CALLBACK_URL || '',
  GEMINI_API_BASE:
    process.env.GEMINI_API_BASE ||
    'https://generativelanguage.googleapis.com/v1beta',
  GEMINI_API_KEY: process.env.GEMINI_API_KEY || '',
  GEMINI_MODEL: process.env.GEMINI_MODEL?.trim() || 'gemini-2.0-flash',
  MONGO_DEV_MEMORY: parseBoolean(process.env.MONGO_DEV_MEMORY, false),
  FRONTEND_URL: process.env.FRONTEND_URL || 'http://localhost:3000',
  SMTP_HOST: process.env.SMTP_HOST,
  SMTP_USER: process.env.SMTP_USER,
  SMTP_PASS: process.env.SMTP_PASS,
  PORT: normalizePort(process.env.PORT),
  FORCE_IPV4: parseBoolean(process.env.FORCE_IPV4, true),
  DNS_SERVERS: parseDnsServers(process.env.DNS_SERVERS)
};
