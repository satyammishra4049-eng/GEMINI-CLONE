"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.authenticate = exports.requireVerified = exports.requireAuth = void 0;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const env_1 = require("../config/env");
const User_1 = __importDefault(require("../models/User"));
const extractBearerToken = (req) => {
    const header = req.headers.authorization;
    if (header?.startsWith('Bearer ')) {
        return header.slice(7).trim();
    }
    return null;
};
/** Verifies JWT from Authorization header or httpOnly cookie. */
const requireAuth = async (req, res, next) => {
    const token = extractBearerToken(req) || req.cookies?.token;
    if (!token) {
        return res.status(401).json({ success: false, message: 'Authentication required. Please sign in.' });
    }
    try {
        const payload = jsonwebtoken_1.default.verify(token, env_1.env.JWT_SECRET);
        const user = await User_1.default.findById(payload.userId).select('+password');
        if (!user) {
            return res.status(401).json({ success: false, message: 'Invalid session. Please sign in again.' });
        }
        req.user = user;
        next();
    }
    catch {
        return res.status(401).json({ success: false, message: 'Invalid or expired token. Please sign in again.' });
    }
};
exports.requireAuth = requireAuth;
/** Blocks API usage until email is verified (Google users are auto-verified). */
const requireVerified = (req, res, next) => {
    if (!req.user?.isVerified) {
        return res.status(403).json({
            success: false,
            message: 'Email verification required before using chat.',
            code: 'EMAIL_NOT_VERIFIED'
        });
    }
    next();
};
exports.requireVerified = requireVerified;
/** @deprecated Use requireAuth */
exports.authenticate = exports.requireAuth;
