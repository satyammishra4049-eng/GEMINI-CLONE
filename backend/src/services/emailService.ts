import { env } from '../config/env';
import { logger } from '../utils/logger';

export const sendVerificationEmail = async (email: string, code: string): Promise<void> => {
  const subject = 'Your Gemini Chat verification code';
  const body = `Your verification code is: ${code}\n\nIt expires in 10 minutes.`;

  if (env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS) {
    // Optional: install nodemailer and wire SMTP when configured
    logger.info('SMTP configured but nodemailer not installed — logging code instead', { email });
  }

  logger.info(`Verification code for ${email}`, {
    code: env.NODE_ENV === 'development' ? code : '[hidden in production logs]'
  });

  if (env.NODE_ENV === 'development') {
    console.log(`\n📧 [DEV] Verification code for ${email}: ${code}\n`);
  }
};
