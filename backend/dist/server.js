"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const compression_1 = __importDefault(require("compression"));
const cors_1 = __importDefault(require("cors"));
const express_1 = __importDefault(require("express"));
const helmet_1 = __importDefault(require("helmet"));
const morgan_1 = __importDefault(require("morgan"));
const passport_1 = __importDefault(require("passport"));
const cookie_parser_1 = __importDefault(require("cookie-parser"));
const env_1 = require("./config/env");
const db_1 = require("./config/db");
const errorHandler_1 = require("./middleware/errorHandler");
const rateLimiter_1 = require("./middleware/rateLimiter");
const googleStrategy_1 = require("./utils/googleStrategy");
const logger_1 = require("./utils/logger");
const authRoutes_1 = __importDefault(require("./routes/authRoutes"));
const chatRoutes_1 = __importDefault(require("./routes/chatRoutes"));
const userRoutes_1 = __importDefault(require("./routes/userRoutes"));
const fileRoutes_1 = __importDefault(require("./routes/fileRoutes"));
const app = (0, express_1.default)();
app.set('trust proxy', env_1.env.NODE_ENV === 'production');
app.use((0, helmet_1.default)());
app.use((0, compression_1.default)());
const isLocalhostOrigin = (origin) => /^https?:\/\/(?:localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
const allowedOrigins = new Set([
    env_1.env.FRONTEND_URL,
    'http://localhost:3000',
    'http://localhost:3001',
    'http://localhost:3002'
]);
app.use((0, cors_1.default)({
    origin: (origin, callback) => {
        if (!origin || allowedOrigins.has(origin) || isLocalhostOrigin(origin)) {
            return callback(null, true);
        }
        return callback(new Error(`CORS origin not allowed: ${origin}`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    exposedHeaders: ['Authorization']
}));
app.use(express_1.default.json({ limit: '10mb' }));
app.use(express_1.default.urlencoded({ extended: true, limit: '10mb' }));
app.use((0, cookie_parser_1.default)());
if (env_1.env.NODE_ENV !== 'test') {
    app.use((0, morgan_1.default)('tiny'));
}
app.use(rateLimiter_1.rateLimiter);
try {
    (0, googleStrategy_1.registerGoogleStrategy)(passport_1.default);
}
catch (error) {
    logger_1.logger.warn('Google OAuth disabled — email auth still available', {
        message: error instanceof Error ? error.message : String(error)
    });
}
app.use(passport_1.default.initialize());
app.get('/health', (_req, res) => {
    res.status(200).json({
        status: 'ok',
        db: (0, db_1.isDatabaseReady)() ? 'connected' : 'disconnected',
        uptime: process.uptime(),
        timestamp: new Date().toISOString()
    });
});
app.get('/health/db', (_req, res) => {
    const db = (0, db_1.getDatabaseStatus)();
    const httpStatus = db.ready ? 200 : 503;
    res.status(httpStatus).json({
        status: db.ready ? 'connected' : 'disconnected',
        database: db
    });
});
app.get('/readiness', (_req, res) => {
    const dbReady = (0, db_1.isDatabaseReady)();
    res.status(dbReady ? 200 : 503).json({
        status: dbReady ? 'ready' : 'degraded',
        database: (0, db_1.getDatabaseStatus)()
    });
});
app.use('/auth', authRoutes_1.default);
app.use('/api/chats', chatRoutes_1.default);
app.use('/api/users', userRoutes_1.default);
app.use('/api/files', fileRoutes_1.default);
app.use(errorHandler_1.errorHandler);
const shutdown = async (signal, httpServer) => {
    logger_1.logger.info(`Received ${signal}, shutting down gracefully.`);
    const exit = async () => {
        await (0, db_1.closeDatabase)();
        logger_1.logger.info('HTTP server closed. Exiting process.');
        process.exit(0);
    };
    if (httpServer) {
        httpServer.close(() => {
            void exit();
        });
    }
    else {
        await exit();
    }
};
let server = null;
const listenOnPort = (port) => {
    server = app.listen(port, () => {
        logger_1.logger.info(`🚀 Backend running on http://localhost:${port}`);
    });
    server.on('error', (error) => {
        if (error.code === 'EADDRINUSE') {
            const fallbackPort = 5000;
            if (port !== fallbackPort) {
                logger_1.logger.warn(`Port ${port} is in use. Falling back to port ${fallbackPort}.`);
                listenOnPort(fallbackPort);
                return;
            }
        }
        logger_1.logger.error('Failed to start backend', { message: error.message || String(error) });
        process.exit(1);
    });
};
const startServer = () => {
    listenOnPort(env_1.env.PORT);
    process.on('SIGINT', () => void shutdown('SIGINT', server ?? undefined));
    process.on('SIGTERM', () => void shutdown('SIGTERM', server ?? undefined));
    process.on('unhandledRejection', (reason) => logger_1.logger.error('Unhandled Promise Rejection', { reason }));
    process.on('uncaughtException', (error) => logger_1.logger.error('Uncaught Exception', { message: error.message, stack: error.stack }));
};
const main = async () => {
    startServer();
    (0, db_1.connectDatabase)().then((connected) => {
        if (connected) {
            logger_1.logger.info('Database ready for API requests');
        }
        else {
            logger_1.logger.warn('Backend is running without MongoDB. Background retries continue; set MONGO_DEV_MEMORY=true or whitelist Atlas IP.');
        }
    });
};
main().catch((error) => {
    const message = error instanceof Error ? error.message : String(error);
    logger_1.logger.error('Application failed to start', { message });
    process.exit(1);
});
