"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.logout = exports.getAuthUser = exports.handleAuthSuccess = exports.verifyEmail = exports.sendVerificationCode = exports.loginWithEmail = exports.registerWithEmail = void 0;
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const token_1 = require("../utils/token");
const User_1 = __importDefault(require("../models/User"));
const env_1 = require("../config/env");
const emailService_1 = require("../services/emailService");
const userSerializer_1 = require("../utils/userSerializer");
const OTP_TTL_MS = 10 * 60 * 1000;
const generateOtp = () => String(Math.floor(100000 + Math.random() * 900000));
const issueTokenResponse = (res, user, status = 200) => {
    const token = (0, token_1.signToken)(user._id.toString());
    res.cookie('token', token, {
        httpOnly: true,
        secure: env_1.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 30 * 24 * 60 * 60 * 1000
    });
    return res.status(status).json({
        success: true,
        token,
        user: (0, userSerializer_1.toPublicUser)(user)
    });
};
const assignVerificationCode = async (user) => {
    const code = generateOtp();
    user.verificationCode = code;
    user.verificationExpires = new Date(Date.now() + OTP_TTL_MS);
    user.isVerified = false;
    await user.save();
    await (0, emailService_1.sendVerificationEmail)(user.email, code);
    return code;
};
const registerWithEmail = async (req, res, next) => {
    try {
        const { name, email, password, phone } = req.body;
        if (!name?.trim() || !email?.trim() || !password || password.length < 8) {
            return res.status(400).json({
                success: false,
                message: 'Name, email, and password (min 8 characters) are required.'
            });
        }
        const normalizedEmail = email.trim().toLowerCase();
        const existing = await User_1.default.findOne({ email: normalizedEmail });
        if (existing?.isVerified) {
            return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
        }
        const hashed = await bcryptjs_1.default.hash(password, 12);
        const user = existing ||
            new User_1.default({
                name: name.trim(),
                email: normalizedEmail,
                phone: phone?.trim(),
                oauthProvider: 'local'
            });
        user.name = name.trim();
        user.password = hashed;
        if (phone)
            user.phone = phone.trim();
        user.oauthProvider = 'local';
        const devCode = await assignVerificationCode(user);
        res.status(201).json({
            success: true,
            message: 'Verification code sent to your email.',
            requiresVerification: true,
            user: (0, userSerializer_1.toPublicUser)(user),
            ...(env_1.env.NODE_ENV === 'development' ? { devCode } : {})
        });
    }
    catch (error) {
        next(error);
    }
};
exports.registerWithEmail = registerWithEmail;
const loginWithEmail = async (req, res, next) => {
    try {
        const { email, password } = req.body;
        if (!email?.trim() || !password) {
            return res.status(400).json({ success: false, message: 'Email and password are required.' });
        }
        const user = await User_1.default.findOne({ email: email.trim().toLowerCase() }).select('+password');
        if (!user?.password) {
            return res.status(401).json({ success: false, message: 'Invalid email or password.' });
        }
        const valid = await bcryptjs_1.default.compare(password, user.password);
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
                user: (0, userSerializer_1.toPublicUser)(user),
                ...(env_1.env.NODE_ENV === 'development' ? { devCode } : {})
            });
        }
        return issueTokenResponse(res, user);
    }
    catch (error) {
        next(error);
    }
};
exports.loginWithEmail = loginWithEmail;
const sendVerificationCode = async (req, res, next) => {
    try {
        const { email } = req.body;
        if (!email?.trim()) {
            return res.status(400).json({ success: false, message: 'Email is required.' });
        }
        const user = await User_1.default.findOne({ email: email.trim().toLowerCase() });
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
            ...(env_1.env.NODE_ENV === 'development' ? { devCode } : {})
        });
    }
    catch (error) {
        next(error);
    }
};
exports.sendVerificationCode = sendVerificationCode;
const verifyEmail = async (req, res, next) => {
    try {
        const { email, code } = req.body;
        if (!email?.trim() || !code?.trim()) {
            return res.status(400).json({ success: false, message: 'Email and verification code are required.' });
        }
        const user = await User_1.default.findOne({ email: email.trim().toLowerCase() }).select('+verificationCode +verificationExpires');
        if (!user) {
            return res.status(404).json({ success: false, message: 'Account not found.' });
        }
        if (!user.verificationCode ||
            !user.verificationExpires ||
            user.verificationExpires < new Date()) {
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
    }
    catch (error) {
        next(error);
    }
};
exports.verifyEmail = verifyEmail;
const handleAuthSuccess = async (req, res, next) => {
    try {
        const user = req.user;
        if (!user) {
            return res.status(401).json({ success: false, message: 'Google authentication failed' });
        }
        if (!user.isVerified) {
            user.isVerified = true;
            await user.save();
        }
        const token = (0, token_1.signToken)(user._id.toString());
        res.cookie('token', token, {
            httpOnly: true,
            secure: env_1.env.NODE_ENV === 'production',
            sameSite: 'lax',
            maxAge: 30 * 24 * 60 * 60 * 1000
        });
        const redirectUrl = new URL(`${env_1.env.FRONTEND_URL}/auth/success`);
        redirectUrl.searchParams.set('token', token);
        return res.redirect(redirectUrl.toString());
    }
    catch (error) {
        next(error);
    }
};
exports.handleAuthSuccess = handleAuthSuccess;
const getAuthUser = async (req, res) => {
    const user = req.user;
    res.json({ success: true, user: user ? (0, userSerializer_1.toPublicUser)(user) : null });
};
exports.getAuthUser = getAuthUser;
const logout = async (_req, res) => {
    res.clearCookie('token');
    res.json({ success: true, message: 'Logged out successfully' });
};
exports.logout = logout;
