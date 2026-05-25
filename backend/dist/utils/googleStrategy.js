"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerGoogleStrategy = void 0;
const passport_google_oauth20_1 = require("passport-google-oauth20");
const env_1 = require("../config/env");
const User_1 = __importDefault(require("../models/User"));
const registerGoogleStrategy = (passportInstance) => {
    const clientID = env_1.env.GOOGLE_CLIENT_ID || '';
    const clientSecret = env_1.env.GOOGLE_CLIENT_SECRET || '';
    const callbackURL = env_1.env.GOOGLE_OAUTH_REDIRECT || env_1.env.GOOGLE_CALLBACK_URL || '';
    if (!clientID || !clientSecret || !callbackURL) {
        throw new Error('Google OAuth configuration is incomplete. Please set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and GOOGLE_OAUTH_REDIRECT or GOOGLE_CALLBACK_URL.');
    }
    passportInstance.use(new passport_google_oauth20_1.Strategy({
        clientID,
        clientSecret,
        callbackURL
    }, async (accessToken, refreshToken, profile, done) => {
        try {
            const email = profile.emails?.[0]?.value;
            if (!email) {
                return done(new Error('Google account is missing an email address'), false);
            }
            const user = await User_1.default.findOneAndUpdate({ email }, {
                name: profile.displayName,
                avatar: profile.photos?.[0]?.value,
                googleId: profile.id,
                oauthProvider: 'google',
                isVerified: true
            }, { upsert: true, new: true, setDefaultsOnInsert: true });
            done(null, user);
        }
        catch (error) {
            done(error, false);
        }
    }));
};
exports.registerGoogleStrategy = registerGoogleStrategy;
