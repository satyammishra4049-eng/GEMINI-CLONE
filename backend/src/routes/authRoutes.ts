import express from 'express';
import passport from 'passport';
import { requireAuth } from '../middleware/authMiddleware';
import { requireDatabase } from '../middleware/requireDatabase';
import {
  getAuthUser,
  handleAuthSuccess,
  loginWithEmail,
  logout,
  registerWithEmail,
  sendVerificationCode,
  verifyEmail
} from '../controllers/authController';

const router = express.Router();

router.post('/register', requireDatabase, registerWithEmail);
router.post('/login', requireDatabase, loginWithEmail);
router.post('/send-code', requireDatabase, sendVerificationCode);
router.post('/verify-email', requireDatabase, verifyEmail);

router.get('/google', passport.authenticate('google', { scope: ['profile', 'email'], session: false }));
router.get(
  '/google/callback',
  passport.authenticate('google', { session: false, failureRedirect: `${process.env.FRONTEND_URL || 'http://localhost:3000'}/auth/error` }),
  handleAuthSuccess
);

router.get('/me', requireDatabase, requireAuth, getAuthUser);
router.post('/logout', requireDatabase, requireAuth, logout);

export default router;
