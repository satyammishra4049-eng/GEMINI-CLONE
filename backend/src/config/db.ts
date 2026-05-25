import mongoose, { Connection } from 'mongoose';
import { env } from './env';
import {
  buildMongoConnectionUri,
  configureDns,
  fetchPublicIp,
  sanitizeMongoUri,
  type DnsDiagnostics,
  type UriBuildResult
} from './mongodbUri';
import { logger } from '../utils/logger';
import { startDevMemoryMongo } from './devMongo';

export type DatabaseStatus = {
  ready: boolean;
  state: number;
  stateLabel: string;
  lastError: string | null;
  retryCount: number;
  lastConnectedAt: string | null;
  uriSource: UriBuildResult['source'] | null;
  diagnostics: DnsDiagnostics | null;
  publicIp: string | null;
};

const STATE_LABELS: Record<number, string> = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
  99: 'uninitialized'
};

const DEFAULT_MAX_RETRIES = 5;
const DEFAULT_SERVER_SELECTION_TIMEOUT_MS = 15_000;
const DEFAULT_CONNECT_TIMEOUT_MS = 15_000;
const DEFAULT_SOCKET_TIMEOUT_MS = 45_000;
const DEFAULT_RETRY_MIN_MS = 2_000;
const DEFAULT_RETRY_MAX_MS = 30_000;
const BACKGROUND_RETRY_INTERVAL_MS = 30_000;

let connectionUri = '';
let uriBuildResult: UriBuildResult | null = null;
let lastError: string | null = null;
let retryCount = 0;
let lastConnectedAt: string | null = null;
let publicIp: string | null = null;
let isShuttingDown = false;
let backgroundRetryTimer: ReturnType<typeof setInterval> | null = null;
let connectInFlight: Promise<boolean> | null = null;
let eventsRegistered = false;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const isPlaceholderValue = (value: string) => /<.*>|<db_password>|your_mongo/i.test(value);

const connectionStateLabel = (state: number) => STATE_LABELS[state] ?? `unknown(${state})`;

const getMongooseOptions = (): mongoose.ConnectOptions => ({
  dbName: env.MONGO_DB,
  serverSelectionTimeoutMS: env.MONGO_SERVER_SELECTION_TIMEOUT_MS,
  connectTimeoutMS: env.MONGO_CONNECT_TIMEOUT_MS,
  socketTimeoutMS: env.MONGO_SOCKET_TIMEOUT_MS,
  maxPoolSize: env.MONGO_MAX_POOL_SIZE,
  minPoolSize: 1,
  family: env.FORCE_IPV4 ? 4 : undefined,
  autoSelectFamily: false,
  autoIndex: false,
  retryWrites: true
});

const atlasHintFromError = (message: string): string | null => {
  if (/whitelist|IP that isn't|Network Access/i.test(message)) {
    return `Add your public IP (${publicIp ?? 'see Atlas Network Access'}) to MongoDB Atlas → Network Access → Add IP Address (or 0.0.0.0/0 for dev only).`;
  }
  if (/authentication failed|bad auth/i.test(message)) {
    return 'Verify MONGO_URI username/password in Atlas → Database Access.';
  }
  if (/SSL|TLS|tlsv1 alert internal error/i.test(message)) {
    return 'TLS failure: confirm replicaSet/authSource, disable SSL inspection in antivirus, and whitelist your IP in Atlas.';
  }
  if (/ECONNREFUSED|querySrv|ENOTFOUND/i.test(message)) {
    return 'DNS failure: use MONGO_URI_DIRECT or set DNS_SERVERS=8.8.8.8,1.1.1.1 and FORCE_IPV4=true.';
  }
  return null;
};

const logStartupDiagnostics = () => {
  logger.info('MongoDB startup diagnostics', {
    node: process.version,
    platform: process.platform,
    forceIpv4: env.FORCE_IPV4,
    dnsServers: env.DNS_SERVERS,
    uriSource: uriBuildResult?.source ?? null,
    sanitizedUri: connectionUri ? sanitizeMongoUri(connectionUri) : null,
    diagnostics: uriBuildResult?.diagnostics ?? null,
    publicIp,
    mongooseReadyState: mongoose.connection.readyState,
    stateLabel: connectionStateLabel(mongoose.connection.readyState)
  });
};

const registerConnectionEvents = (connection: Connection) => {
  if (eventsRegistered) return;
  eventsRegistered = true;

  connection.on('connected', () => {
    lastConnectedAt = new Date().toISOString();
    lastError = null;
    logger.info('MongoDB connection event: connected');
  });

  connection.on('disconnected', () => {
    logger.warn('MongoDB connection event: disconnected');
  });

  connection.on('reconnected', () => {
    lastConnectedAt = new Date().toISOString();
    lastError = null;
    logger.info('MongoDB connection event: reconnected');
  });

  connection.on('error', (error: Error) => {
    lastError = error.message;
    logger.error('MongoDB connection event: error', { message: error.message });
  });
};

const pingDatabase = async (): Promise<void> => {
  if (!mongoose.connection.db) {
    throw new Error('MongoDB database handle is not available');
  }
  await mongoose.connection.db.admin().command({ ping: 1 });
};

export const getDatabaseStatus = (): DatabaseStatus => ({
  ready: isDatabaseReady(),
  state: mongoose.connection.readyState,
  stateLabel: connectionStateLabel(mongoose.connection.readyState),
  lastError,
  retryCount,
  lastConnectedAt,
  uriSource: uriBuildResult?.source ?? null,
  diagnostics: uriBuildResult?.diagnostics ?? null,
  publicIp
});

export const isDatabaseReady = (): boolean =>
  mongoose.connection.readyState === 1 && mongoose.connection.db != null;

const connectDevMemoryFallback = async (): Promise<boolean> => {
  if (env.NODE_ENV === 'production') return false;

  try {
    logger.warn('Atlas/local Mongo unavailable — starting in-memory MongoDB (dev only)');
    const memUri = await startDevMemoryMongo();
    connectionUri = memUri.endsWith('/')
      ? `${memUri}${env.MONGO_DB}`
      : `${memUri}/${env.MONGO_DB}`;
    uriBuildResult = {
      uri: connectionUri,
      source: 'direct',
      diagnostics: {
        srvResolved: false,
        txtResolved: false,
        hosts: [],
        replicaSet: null,
        authSource: 'admin',
        resolverUsed: [],
        warnings: ['Using mongodb-memory-server for local development']
      }
    };
    return attemptConnect(3);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error('In-memory MongoDB fallback failed', { message });
    return false;
  }
};

const prepareConnectionUri = async (): Promise<boolean> => {
  if (env.MONGO_DEV_MEMORY && env.NODE_ENV !== 'production') {
    return connectDevMemoryFallback();
  }

  const rawUri = env.MONGO_URI.trim();
  if (!rawUri) {
    logger.warn('MONGO_URI is not configured. Skipping MongoDB connection.');
    if (env.NODE_ENV !== 'production') {
      return connectDevMemoryFallback();
    }
    return false;
  }
  if (isPlaceholderValue(rawUri)) {
    logger.error('MONGO_URI contains a placeholder. Update .env with real Atlas credentials.');
    return false;
  }

  configureDns(env.DNS_SERVERS);
  publicIp = await fetchPublicIp();
  if (publicIp) {
    logger.info('Detected public IP for Atlas Network Access', { publicIp });
  }

  try {
    uriBuildResult = await buildMongoConnectionUri(rawUri, env.MONGO_URI_DIRECT, env.DNS_SERVERS);
    connectionUri = uriBuildResult.uri;
    logStartupDiagnostics();
    return true;
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    lastError = message;
    logger.error('Failed to build MongoDB connection URI', { message });
    return false;
  }
};

const attemptConnect = async (maxRetries: number): Promise<boolean> => {
  if (!connectionUri || isShuttingDown) return false;

  registerConnectionEvents(mongoose.connection);
  const options = getMongooseOptions();

  for (let attempt = 1; attempt <= maxRetries; attempt += 1) {
    if (isShuttingDown) return false;
    retryCount += 1;

    try {
      if (mongoose.connection.readyState !== 0) {
        await mongoose.disconnect();
      }

      logger.info(`Attempting MongoDB connection (${attempt}/${maxRetries})`, {
        uri: sanitizeMongoUri(connectionUri),
        state: connectionStateLabel(mongoose.connection.readyState)
      });

      await mongoose.connect(connectionUri, options);
      await pingDatabase();

      lastError = null;
      lastConnectedAt = new Date().toISOString();
      logger.info('✅ MongoDB connected');
      logger.info('✅ Database ping successful');
      return true;
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      lastError = message;
      const hint = atlasHintFromError(message);
      logger.error(`MongoDB connection attempt ${attempt} failed`, {
        message,
        hint
      });

      try {
        if (mongoose.connection.readyState !== 0) {
          await mongoose.disconnect();
        }
      } catch {
        // ignore cleanup errors between retries
      }

      if (attempt >= maxRetries) break;

      const delay = Math.min(
        DEFAULT_RETRY_MIN_MS * Math.pow(2, attempt - 1),
        DEFAULT_RETRY_MAX_MS
      );
      logger.warn(`Retrying MongoDB in ${delay}ms`, { nextAttempt: attempt + 1 });
      await sleep(delay);
    }
  }

  logger.error('MongoDB connection failed after maximum retry attempts', {
    retryCount,
    lastError,
    atlasHint: lastError ? atlasHintFromError(lastError) : null
  });
  return false;
};

const scheduleBackgroundRetry = () => {
  if (backgroundRetryTimer || isShuttingDown) return;

  backgroundRetryTimer = setInterval(async () => {
    if (isShuttingDown || isDatabaseReady() || connectInFlight) return;
    logger.info('Background MongoDB retry');
    connectInFlight = connectDatabase(env.MONGO_MAX_RETRIES, false);
    await connectInFlight;
    connectInFlight = null;
  }, BACKGROUND_RETRY_INTERVAL_MS);

  backgroundRetryTimer.unref?.();
};

export const connectDatabase = async (
  maxRetries = env.MONGO_MAX_RETRIES || DEFAULT_MAX_RETRIES,
  prepareUri = true
): Promise<boolean> => {
  if (isShuttingDown) return false;
  if (connectInFlight) return connectInFlight;

  const run = async () => {
    if (prepareUri || !connectionUri) {
      const ready = await prepareConnectionUri();
      if (!ready) {
        scheduleBackgroundRetry();
        return false;
      }
    }

    let connected = await attemptConnect(maxRetries);
    if (!connected && env.NODE_ENV !== 'production') {
      connected = await connectDevMemoryFallback();
    }
    if (!connected) {
      scheduleBackgroundRetry();
    } else if (backgroundRetryTimer) {
      clearInterval(backgroundRetryTimer);
      backgroundRetryTimer = null;
    }
    return connected;
  };

  connectInFlight = run();
  try {
    return await connectInFlight;
  } finally {
    connectInFlight = null;
  }
};

export const closeDatabase = async (): Promise<void> => {
  isShuttingDown = true;

  if (backgroundRetryTimer) {
    clearInterval(backgroundRetryTimer);
    backgroundRetryTimer = null;
  }

  if (mongoose.connection.readyState === 0) {
    logger.info('MongoDB already disconnected');
    return;
  }

  try {
    await mongoose.disconnect();
    lastError = null;
    logger.info('MongoDB disconnected');
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error('Error during MongoDB disconnect', { message });
  }
};
