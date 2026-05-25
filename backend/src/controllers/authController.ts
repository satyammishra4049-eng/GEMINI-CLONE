import { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import { signToken } from '../utils/token';
import User from '../models/User';
import { env } from '../config/env';
import { sendVerificationEmail } from '../services/emailService';
import { toPublicUser } from '../utils/userSerializer';

const OTP_TTL_MS = 10 * 60 * 1000;

const generateOtp = () => String(Math.floor(100000 + Math.random() * 900000));

const issueTokenResponse = (res: Response, user: InstanceType<typeof User>, status = 200) => {
  const token = signToken(user._id.toString());
  res.cookie('token', token, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 30 * 24 * 60 * 60 * 1000
  });
  return res.status(status).json({
    success: true,
    token,
    user: toPublicUser(user)
  });
};

const assignVerificationCode = async (user: InstanceType<typeof User>) => {
  const code = generateOtp();
  user.verificationCode = code;
  user.verificationExpires = new Date(Date.now() + OTP_TTL_MS);
  user.isVerified = false;
  await user.save();
  await sendVerificationEmail(user.email, code);
  return code;
};

export const registerWithEmail = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { name, email, password, phone } = req.body as {
      name?: string;
      email?: string;
      password?: string;
      phone?: string;
    };

    if (!name?.trim() || !email?.trim() || !password || password.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, and password (min 8 characters) are required.'
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing?.isVerified) {
      return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
    }

    const hashed = await bcrypt.hash(password, 12);
    const user =
      existing ||
      new User({
        name: name.trim(),
        email: normalizedEmail,
        phone: phone?.trim(),
        oauthProvider: 'local'
      });

    user.name = name.trim();
    user.password = hashed;
    if (phone) user.phone = phone.trim();
    user.oauthProvider = 'local';

    const devCode = await assignVerificationCode(user);

    res.status(201).json({
      success: true,
      message: 'Verification code sent to your email.',
      requiresVerification: true,
      user: toPublicUser(user),
      ...(env.NODE_ENV === 'development' ? { devCode } : {})
    });
  } catch (error) {
    next(error);
  }
};

export const loginWithEmail = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, password } = req.body as { email?: string; password?: string };
    if (!email?.trim() || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required.' });
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+password');
    if (!user?.password) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    if (!user.isVerified) {
      const devCode = await assignVerificationCode(user);
      return res.status(403).json({
        success: false,
        message: 'Please verify your email before signing in.',
        code: 'EMAIL_NOT_VERIFIED',
        requiresVerification: true,
        user: toPublicUser(user),
        ...(env.NODE_ENV === 'development' ? { devCode } : {})
      });
    }

    return issueTokenResponse(res, user);
  } catch (error) {
    next(error);
  }
};

export const sendVerificationCode = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email } = req.body as { email?: string };
    if (!email?.trim()) {
      return res.status(400).json({ success: false, message: 'Email is required.' });
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() });
    if (!user) {
      return res.status(404).json({ success: false, message: 'No account found for this email.' });
    }
    if (user.isVerified) {
      return res.status(400).json({ success: false, message: 'Email is already verified.' });
    }

    const devCode = await assignVerificationCode(user);
    res.json({
      success: true,
      message: 'Verification code sent.',
      ...(env.NODE_ENV === 'development' ? { devCode } : {})
    });
  } catch (error) {
    next(error);
  }
};

export const verifyEmail = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, code } = req.body as { email?: string; code?: string };
    if (!email?.trim() || !code?.trim()) {
      return res.status(400).json({ success: false, message: 'Email and verification code are required.' });
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() }).select(
      '+verificationCode +verificationExpires'
    );
    if (!user) {
      return res.status(404).json({ success: false, message: 'Account not found.' });
    }

    if (
      !user.verificationCode ||
      !user.verificationExpires ||
      user.verificationExpires < new Date()
    ) {
      return res.status(400).json({ success: false, message: 'Verification code expired. Request a new one.' });
    }

    if (user.verificationCode !== code.trim()) {
      return res.status(400).json({ success: false, message: 'Invalid verification code.' });
    }

    user.isVerified = true;
    user.verificationCode = undefined;
    user.verificationExpires = undefined;
    await user.save();

    return issueTokenResponse(res, user);
  } catch (error) {
    next(error);
  }
};

export const handleAuthSuccess = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = req.user as InstanceType<typeof User> | undefined;
    if (!user) {
      return res.status(401).json({ success: false, message: 'Google authentication failed' });
    }

    if (!user.isVerified) {
      user.isVerified = true;
      await user.save();
    }

    const token = signToken(user._id.toString());
    res.cookie('token', token, {
      httpOnly: true,
      secure: env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 30 * 24 * 60 * 60 * 1000
    });

    const redirectUrl = new URL(`${env.FRONTEND_URL}/auth/success`);
    redirectUrl.searchParams.set('token', token);
    return res.redirect(redirectUrl.toString());
  } catch (error) {
    next(error);
  }
};

export const getAuthUser = async (req: Request, res: Response) => {
  const user = req.user;
  res.json({ success: true, user: user ? toPublicUser(user) : null });
};

export const logout = async (_req: Request, res: Response) => {
  res.clearCookie('token');
  res.json({ success: true, message: 'Logged out successfully' });
};
