import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import User from '../models/User';

/** Request after requireAuth — req.user is set. */
export type AuthRequest = Request;

const extractBearerToken = (req: Request): string | null => {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }
  return null;
};

/** Verifies JWT from Authorization header or httpOnly cookie. */
export const requireAuth = async (req: Request, res: Response, next: NextFunction) => {
  const token = extractBearerToken(req) || (req.cookies?.token as string | undefined);

  if (!token) {
    return res.status(401).json({ success: false, message: 'Authentication required. Please sign in.' });
  }

  try {
    const payload = jwt.verify(token, env.JWT_SECRET) as { userId: string };
    const user = await User.findById(payload.userId).select('+password');
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid session. Please sign in again.' });
    }

    req.user = user;
    next();
  } catch {
    return res.status(401).json({ success: false, message: 'Invalid or expired token. Please sign in again.' });
  }
};

/** Blocks API usage until email is verified (Google users are auto-verified). */
export const requireVerified = (req: Request, res: Response, next: NextFunction) => {
  if (!req.user?.isVerified) {
    return res.status(403).json({
      success: false,
      message: 'Email verification required before using chat.',
      code: 'EMAIL_NOT_VERIFIED'
    });
  }
  next();
};

/** @deprecated Use requireAuth */
export const authenticate = requireAuth;



