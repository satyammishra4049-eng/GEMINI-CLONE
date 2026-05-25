"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.closeDatabase = exports.connectDatabase = exports.isDatabaseReady = exports.getDatabaseStatus = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const env_1 = require("./env");
const mongodbUri_1 = require("./mongodbUri");
const logger_1 = require("../utils/logger");
const devMongo_1 = require("./devMongo");
const STATE_LABELS = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
    99: 'uninitialized'
};
const DEFAULT_MAX_RETRIES = 5;
const DEFAULT_SERVER_SELECTION_TIMEOUT_MS = 15000;
const DEFAULT_CONNECT_TIMEOUT_MS = 15000;
const DEFAULT_SOCKET_TIMEOUT_MS = 45000;
const DEFAULT_RETRY_MIN_MS = 2000;
const DEFAULT_RETRY_MAX_MS = 30000;
const BACKGROUND_RETRY_INTERVAL_MS = 30000;
let connectionUri = '';
let uriBuildResult = null;
let lastError = null;
let retryCount = 0;
let lastConnectedAt = null;
let publicIp = null;
let isShuttingDown = false;
let backgroundRetryTimer = null;
let connectInFlight = null;
let eventsRegistered = false;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const isPlaceholderValue = (value) => /<.*>|<db_password>|your_mongo/i.test(value);
const connectionStateLabel = (state) => STATE_LABELS[state] ?? `unknown(${state})`;
const getMongooseOptions = () => ({
    dbName: env_1.env.MONGO_DB,
    serverSelectionTimeoutMS: env_1.env.MONGO_SERVER_SELECTION_TIMEOUT_MS,
    connectTimeoutMS: env_1.env.MONGO_CONNECT_TIMEOUT_MS,
    socketTimeoutMS: env_1.env.MONGO_SOCKET_TIMEOUT_MS,
    maxPoolSize: env_1.env.MONGO_MAX_POOL_SIZE,
    minPoolSize: 1,
    family: env_1.env.FORCE_IPV4 ? 4 : undefined,
    autoSelectFamily: false,
    autoIndex: false,
    retryWrites: true
});
const atlasHintFromError = (message) => {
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
    logger_1.logger.info('MongoDB startup diagnostics', {
        node: process.version,
        platform: process.platform,
        forceIpv4: env_1.env.FORCE_IPV4,
        dnsServers: env_1.env.DNS_SERVERS,
        uriSource: uriBuildResult?.source ?? null,
        sanitizedUri: connectionUri ? (0, mongodbUri_1.sanitizeMongoUri)(connectionUri) : null,
        diagnostics: uriBuildResult?.diagnostics ?? null,
        publicIp,
        mongooseReadyState: mongoose_1.default.connection.readyState,
        stateLabel: connectionStateLabel(mongoose_1.default.connection.readyState)
    });
};
const registerConnectionEvents = (connection) => {
    if (eventsRegistered)
        return;
    eventsRegistered = true;
    connection.on('connected', () => {
        lastConnectedAt = new Date().toISOString();
        lastError = null;
        logger_1.logger.info('MongoDB connection event: connected');
    });
    connection.on('disconnected', () => {
        logger_1.logger.warn('MongoDB connection event: disconnected');
    });
    connection.on('reconnected', () => {
        lastConnectedAt = new Date().toISOString();
        lastError = null;
        logger_1.logger.info('MongoDB connection event: reconnected');
    });
    connection.on('error', (error) => {
        lastError = error.message;
        logger_1.logger.error('MongoDB connection event: error', { message: error.message });
    });
};
const pingDatabase = async () => {
    if (!mongoose_1.default.connection.db) {
        throw new Error('MongoDB database handle is not available');
    }
    await mongoose_1.default.connection.db.admin().command({ ping: 1 });
};
const getDatabaseStatus = () => ({
    ready: (0, exports.isDatabaseReady)(),
    state: mongoose_1.default.connection.readyState,
    stateLabel: connectionStateLabel(mongoose_1.default.connection.readyState),
    lastError,
    retryCount,
    lastConnectedAt,
    uriSource: uriBuildResult?.source ?? null,
    diagnostics: uriBuildResult?.diagnostics ?? null,
    publicIp
});
exports.getDatabaseStatus = getDatabaseStatus;
const isDatabaseReady = () => mongoose_1.default.connection.readyState === 1 && mongoose_1.default.connection.db != null;
exports.isDatabaseReady = isDatabaseReady;
const connectDevMemoryFallback = async () => {
    if (env_1.env.NODE_ENV === 'production')
        return false;
    try {
        logger_1.logger.warn('Atlas/local Mongo unavailable — starting in-memory MongoDB (dev only)');
        const memUri = await (0, devMongo_1.startDevMemoryMongo)();
        connectionUri = memUri.endsWith('/')
            ? `${memUri}${env_1.env.MONGO_DB}`
            : `${memUri}/${env_1.env.MONGO_DB}`;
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
    }
    catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        logger_1.logger.error('In-memory MongoDB fallback failed', { message });
        return false;
    }
};
const prepareConnectionUri = async () => {
    if (env_1.env.MONGO_DEV_MEMORY && env_1.env.NODE_ENV !== 'production') {
        return connectDevMemoryFallback();
    }
    const rawUri = env_1.env.MONGO_URI.trim();
    if (!rawUri) {
        logger_1.logger.warn('MONGO_URI is not configured. Skipping MongoDB connection.');
        if (env_1.env.NODE_ENV !== 'production') {
            return connectDevMemoryFallback();
        }
        return false;
    }
    if (isPlaceholderValue(rawUri)) {
        logger_1.logger.error('MONGO_URI contains a placeholder. Update .env with real Atlas credentials.');
        return false;
    }
    (0, mongodbUri_1.configureDns)(env_1.env.DNS_SERVERS);
    publicIp = await (0, mongodbUri_1.fetchPublicIp)();
    if (publicIp) {
        logger_1.logger.info('Detected public IP for Atlas Network Access', { publicIp });
    }
    try {
        uriBuildResult = await (0, mongodbUri_1.buildMongoConnectionUri)(rawUri, env_1.env.MONGO_URI_DIRECT, env_1.env.DNS_SERVERS);
        connectionUri = uriBuildResult.uri;
        logStartupDiagnostics();
        return true;
    }
    catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        lastError = message;
        logger_1.logger.error('Failed to build MongoDB connection URI', { message });
        return false;
    }
};
const attemptConnect = async (maxRetries) => {
    if (!connectionUri || isShuttingDown)
        return false;
    registerConnectionEvents(mongoose_1.default.connection);
    const options = getMongooseOptions();
    for (let attempt = 1; attempt <= maxRetries; attempt += 1) {
        if (isShuttingDown)
            return false;
        retryCount += 1;
        try {
            if (mongoose_1.default.connection.readyState !== 0) {
                await mongoose_1.default.disconnect();
            }
            logger_1.logger.info(`Attempting MongoDB connection (${attempt}/${maxRetries})`, {
                uri: (0, mongodbUri_1.sanitizeMongoUri)(connectionUri),
                state: connectionStateLabel(mongoose_1.default.connection.readyState)
            });
            await mongoose_1.default.connect(connectionUri, options);
            await pingDatabase();
            lastError = null;
            lastConnectedAt = new Date().toISOString();
            logger_1.logger.info('✅ MongoDB connected');
            logger_1.logger.info('✅ Database ping successful');
            return true;
        }
        catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            lastError = message;
            const hint = atlasHintFromError(message);
            logger_1.logger.error(`MongoDB connection attempt ${attempt} failed`, {
                message,
                hint
            });
            try {
                if (mongoose_1.default.connection.readyState !== 0) {
                    await mongoose_1.default.disconnect();
                }
            }
            catch {
                // ignore cleanup errors between retries
            }
            if (attempt >= maxRetries)
                break;
            const delay = Math.min(DEFAULT_RETRY_MIN_MS * Math.pow(2, attempt - 1), DEFAULT_RETRY_MAX_MS);
            logger_1.logger.warn(`Retrying MongoDB in ${delay}ms`, { nextAttempt: attempt + 1 });
            await sleep(delay);
        }
    }
    logger_1.logger.error('MongoDB connection failed after maximum retry attempts', {
        retryCount,
        lastError,
        atlasHint: lastError ? atlasHintFromError(lastError) : null
    });
    return false;
};
const scheduleBackgroundRetry = () => {
    if (backgroundRetryTimer || isShuttingDown)
        return;
    backgroundRetryTimer = setInterval(async () => {
        if (isShuttingDown || (0, exports.isDatabaseReady)() || connectInFlight)
            return;
        logger_1.logger.info('Background MongoDB retry');
        connectInFlight = (0, exports.connectDatabase)(env_1.env.MONGO_MAX_RETRIES, false);
        await connectInFlight;
        connectInFlight = null;
    }, BACKGROUND_RETRY_INTERVAL_MS);
    backgroundRetryTimer.unref?.();
};
const connectDatabase = async (maxRetries = env_1.env.MONGO_MAX_RETRIES || DEFAULT_MAX_RETRIES, prepareUri = true) => {
    if (isShuttingDown)
        return false;
    if (connectInFlight)
        return connectInFlight;
    const run = async () => {
        if (prepareUri || !connectionUri) {
            const ready = await prepareConnectionUri();
            if (!ready) {
                scheduleBackgroundRetry();
                return false;
            }
        }
        let connected = await attemptConnect(maxRetries);
        if (!connected && env_1.env.NODE_ENV !== 'production') {
            connected = await connectDevMemoryFallback();
        }
        if (!connected) {
            scheduleBackgroundRetry();
        }
        else if (backgroundRetryTimer) {
            clearInterval(backgroundRetryTimer);
            backgroundRetryTimer = null;
        }
        return connected;
    };
    connectInFlight = run();
    try {
        return await connectInFlight;
    }
    finally {
        connectInFlight = null;
    }
};
exports.connectDatabase = connectDatabase;
const closeDatabase = async () => {
    isShuttingDown = true;
    if (backgroundRetryTimer) {
        clearInterval(backgroundRetryTimer);
        backgroundRetryTimer = null;
    }
    if (mongoose_1.default.connection.readyState === 0) {
        logger_1.logger.info('MongoDB already disconnected');
        return;
    }
    try {
        await mongoose_1.default.disconnect();
        lastError = null;
        logger_1.logger.info('MongoDB disconnected');
    }
    catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        logger_1.logger.error('Error during MongoDB disconnect', { message });
    }
};
exports.closeDatabase = closeDatabase;
