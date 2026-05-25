import compression from 'compression';
import cors from 'cors';
import express, { Express, Request, Response } from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import passport from 'passport';
import cookieParser from 'cookie-parser';
import { env } from './config/env';
import { connectDatabase, closeDatabase, getDatabaseStatus, isDatabaseReady } from './config/db';
import { errorHandler } from './middleware/errorHandler';
import { rateLimiter } from './middleware/rateLimiter';
import { registerGoogleStrategy } from './utils/googleStrategy';
import { logger } from './utils/logger';
import authRoutes from './routes/authRoutes';
import chatRoutes from './routes/chatRoutes';
import userRoutes from './routes/userRoutes';
import fileRoutes from './routes/fileRoutes';

const app: Express = express();

app.set('trust proxy', env.NODE_ENV === 'production');
app.use(helmet());
app.use(compression());
const isLocalhostOrigin = (origin: string) =>
  /^https?:\/\/(?:localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
const allowedOrigins = new Set([
  env.FRONTEND_URL,
  'http://localhost:3000',
  'http://localhost:3001',
  'http://localhost:3002'
]);
app.use(
  cors({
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
  })
);
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());
if (env.NODE_ENV !== 'test') {
  app.use(morgan('tiny'));
}
app.use(rateLimiter);
try {
  registerGoogleStrategy(passport);
} catch (error) {
  logger.warn('Google OAuth disabled — email auth still available', {
    message: error instanceof Error ? error.message : String(error)
  });
}
app.use(passport.initialize());

app.get('/health', (_req: Request, res: Response) => {
  res.status(200).json({
    status: 'ok',
    db: isDatabaseReady() ? 'connected' : 'disconnected',
    uptime: process.uptime(),
    timestamp: new Date().toISOString()
  });
});

app.get('/health/db', (_req: Request, res: Response) => {
  const db = getDatabaseStatus();
  const httpStatus = db.ready ? 200 : 503;
  res.status(httpStatus).json({
    status: db.ready ? 'connected' : 'disconnected',
    database: db
  });
});

app.get('/readiness', (_req: Request, res: Response) => {
  const dbReady = isDatabaseReady();
  res.status(dbReady ? 200 : 503).json({
    status: dbReady ? 'ready' : 'degraded',
    database: getDatabaseStatus()
  });
});

app.use('/auth', authRoutes);
app.use('/api/chats', chatRoutes);
app.use('/api/users', userRoutes);
app.use('/api/files', fileRoutes);
app.use(errorHandler);

const shutdown = async (signal: string, httpServer?: ReturnType<Express['listen']>) => {
  logger.info(`Received ${signal}, shutting down gracefully.`);

  const exit = async () => {
    await closeDatabase();
    logger.info('HTTP server closed. Exiting process.');
    process.exit(0);
  };

  if (httpServer) {
    httpServer.close(() => {
      void exit();
    });
  } else {
    await exit();
  }
};

let server: ReturnType<Express['listen']> | null = null;

const listenOnPort = (port: number) => {
  server = app.listen(port, () => {
    logger.info(`🚀 Backend running on http://localhost:${port}`);
  });

  server.on('error', (error: NodeJS.ErrnoException) => {
    if (error.code === 'EADDRINUSE') {
      const fallbackPort = 5000;
      if (port !== fallbackPort) {
        logger.warn(`Port ${port} is in use. Falling back to port ${fallbackPort}.`);
        listenOnPort(fallbackPort);
        return;
      }
    }
    logger.error('Failed to start backend', { message: error.message || String(error) });
    process.exit(1);
  });
};

const startServer = () => {
  listenOnPort(env.PORT);
  process.on('SIGINT', () => void shutdown('SIGINT', server ?? undefined));
  process.on('SIGTERM', () => void shutdown('SIGTERM', server ?? undefined));
  process.on('unhandledRejection', (reason) =>
    logger.error('Unhandled Promise Rejection', { reason })
  );
  process.on('uncaughtException', (error) =>
    logger.error('Uncaught Exception', { message: error.message, stack: error.stack })
  );
};

const main = async () => {
  startServer();

  connectDatabase().then((connected) => {
    if (connected) {
      logger.info('Database ready for API requests');
    } else {
      logger.warn(
        'Backend is running without MongoDB. Background retries continue; set MONGO_DEV_MEMORY=true or whitelist Atlas IP.'
      );
    }
  });
};

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  logger.error('Application failed to start', { message });
  process.exit(1);
});
