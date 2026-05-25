"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendVerificationEmail = void 0;
const env_1 = require("../config/env");
const logger_1 = require("../utils/logger");
const sendVerificationEmail = async (email, code) => {
    const subject = 'Your Gemini Chat verification code';
    const body = `Your verification code is: ${code}\n\nIt expires in 10 minutes.`;
    if (env_1.env.SMTP_HOST && env_1.env.SMTP_USER && env_1.env.SMTP_PASS) {
        // Optional: install nodemailer and wire SMTP when configured
        logger_1.logger.info('SMTP configured but nodemailer not installed — logging code instead', { email });
    }
    logger_1.logger.info(`Verification code for ${email}`, {
        code: env_1.env.NODE_ENV === 'development' ? code : '[hidden in production logs]'
    });
    if (env_1.env.NODE_ENV === 'development') {
        console.log(`\n📧 [DEV] Verification code for ${email}: ${code}\n`);
    }
};
exports.sendVerificationEmail = sendVerificationEmail;
