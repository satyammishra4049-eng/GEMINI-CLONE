import { Strategy as GoogleStrategy, VerifyCallback } from 'passport-google-oauth20';
import passport from 'passport';
import { env } from '../config/env';
import User from '../models/User';

export const registerGoogleStrategy = (passportInstance: typeof passport) => {
  const clientID = env.GOOGLE_CLIENT_ID || '';
  const clientSecret = env.GOOGLE_CLIENT_SECRET || '';
  const callbackURL = env.GOOGLE_OAUTH_REDIRECT || env.GOOGLE_CALLBACK_URL || '';

  if (!clientID || !clientSecret || !callbackURL) {
    throw new Error(
      'Google OAuth configuration is incomplete. Please set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and GOOGLE_OAUTH_REDIRECT or GOOGLE_CALLBACK_URL.'
    );
  }

  passportInstance.use(
    new GoogleStrategy(
      {
        clientID,
        clientSecret,
        callbackURL
      },
      async (accessToken: string, refreshToken: string, profile: any, done: VerifyCallback) => {
        try {
          const email = profile.emails?.[0]?.value;
          if (!email) {
            return done(new Error('Google account is missing an email address'), false);
          }

          const user = await User.findOneAndUpdate(
            { email },
            {
              name: profile.displayName,
              avatar: profile.photos?.[0]?.value,
              googleId: profile.id,
              oauthProvider: 'google',
              isVerified: true
            },
            { upsert: true, new: true, setDefaultsOnInsert: true }
          );

          done(null, user);
        } catch (error) {
          done(error as Error, false);
        }
      }
    )
  );
};
