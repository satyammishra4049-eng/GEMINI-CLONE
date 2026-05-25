import { Request, Response, NextFunction } from 'express';
import { isDatabaseReady, getDatabaseStatus } from '../config/db';

export const requireDatabase = (req: Request, res: Response, next: NextFunction) => {
  if (isDatabaseReady()) {
    return next();
  }

  const status = getDatabaseStatus();
  return res.status(503).json({
    success: false,
    message: 'Database is not connected. Please wait a moment and try again.',
    code: 'DATABASE_UNAVAILABLE',
    database: {
      state: status.stateLabel,
      lastError: status.lastError,
      publicIp: status.publicIp
    }
  });
};
