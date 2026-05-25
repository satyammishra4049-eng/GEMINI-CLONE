import jwt from 'jsonwebtoken';
import { env } from '../config/env';

export const signToken = (userId: string) => {
  return jwt.sign({ userId }, env.JWT_SECRET, { expiresIn: '30d' });
};
