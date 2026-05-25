"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.env = void 0;
const dotenv_1 = __importDefault(require("dotenv"));
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const logger_1 = require("../utils/logger");
const envPaths = [
    path_1.default.resolve(process.cwd(), '.env'),
    path_1.default.resolve(process.cwd(), 'backend', '.env'),
    path_1.default.resolve(__dirname, '../../.env')
];
let loadedEnvPath = null;
for (const candidate of envPaths) {
    if (fs_1.default.existsSync(candidate)) {
        dotenv_1.default.config({ path: candidate });
        loadedEnvPath = candidate;
        break;
    }
}
if (!loadedEnvPath) {
    dotenv_1.default.config();
}
if (loadedEnvPath) {
    logger_1.logger.info('✅ Environment loaded', { path: loadedEnvPath });
}
else {
    logger_1.logger.warn('No .env file found. Using process environment variables only.');
}
const isPlaceholder = (value) => {
    if (!value)
        return true;
    return /<.*>|<db_password>|your_mongo/i.test(value);
};
const normalizePort = (value) => {
    const port = value ? Number(value) : 5000;
    return Number.isFinite(port) && port > 0 ? port : 5000;
};
const parseBoolean = (value, defaultValue) => {
    if (value === undefined || value === '')
        return defaultValue;
    return ['1', 'true', 'yes', 'on'].includes(value.toLowerCase());
};
const parseNumber = (value, fallback) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};
const parseDnsServers = (value) => {
    const raw = value?.trim();
    if (!raw)
        return ['8.8.8.8', '1.1.1.1', '8.8.4.4'];
    return raw.split(',').map((s) => s.trim()).filter(Boolean);
};
const buildMongoUri = () => {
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
    logger_1.logger.warn('MONGO_URI is not configured. Database features stay disabled until a valid URI is set.');
}
else if (isPlaceholder(mongoUri)) {
    logger_1.logger.error('MONGO_URI contains a placeholder. Replace it with real Atlas credentials in .env.');
}
const requiredKeys = ['JWT_SECRET', 'FRONTEND_URL'];
const missingKeys = requiredKeys.filter((key) => !process.env[key]);
if (missingKeys.length > 0) {
    logger_1.logger.error('Missing required environment variables', { missingKeys });
    if (process.env.NODE_ENV === 'production') {
        throw new Error(`Missing required environment variables: ${missingKeys.join(', ')}`);
    }
}
exports.env = {
    NODE_ENV: process.env.NODE_ENV || 'development',
    MONGO_URI: mongoUri || '',
    MONGO_URI_DIRECT: process.env.MONGO_URI_DIRECT?.trim(),
    MONGO_USER: process.env.MONGO_USER,
    MONGO_PASS: process.env.MONGO_PASS,
    MONGO_HOST: process.env.MONGO_HOST,
    MONGO_DB: process.env.MONGO_DB?.trim() || 'google-gemani',
    MONGO_MAX_RETRIES: parseNumber(process.env.MONGO_MAX_RETRIES, 5),
    MONGO_MAX_POOL_SIZE: parseNumber(process.env.MONGO_MAX_POOL_SIZE, 20),
    MONGO_SERVER_SELECTION_TIMEOUT_MS: parseNumber(process.env.MONGO_SERVER_SELECTION_TIMEOUT_MS, 15000),
    MONGO_CONNECT_TIMEOUT_MS: parseNumber(process.env.MONGO_CONNECT_TIMEOUT_MS, 15000),
    MONGO_SOCKET_TIMEOUT_MS: parseNumber(process.env.MONGO_SOCKET_TIMEOUT_MS, 45000),
    JWT_SECRET: process.env.JWT_SECRET || '',
    GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID || '',
    GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET || '',
    GOOGLE_OAUTH_REDIRECT: process.env.GOOGLE_OAUTH_REDIRECT || process.env.GOOGLE_CALLBACK_URL || '',
    GOOGLE_CALLBACK_URL: process.env.GOOGLE_CALLBACK_URL || '',
    GEMINI_API_BASE: process.env.GEMINI_API_BASE ||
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
