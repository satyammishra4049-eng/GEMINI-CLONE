"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.logger = void 0;
const formatMessage = (level, message, meta) => {
    const timestamp = new Date().toISOString();
    const payload = typeof meta === 'string' ? meta : meta ? JSON.stringify(meta, null, 2) : '';
    return `[${timestamp}] [${level.toUpperCase()}] ${message}${payload ? `\n${payload}` : ''}`;
};
exports.logger = {
    info: (message, meta) => {
        console.log(formatMessage('info', message, meta));
    },
    warn: (message, meta) => {
        console.warn(formatMessage('warn', message, meta));
    },
    error: (message, meta) => {
        console.error(formatMessage('error', message, meta));
    },
    debug: (message, meta) => {
        if (process.env.NODE_ENV !== 'production') {
            console.debug(formatMessage('debug', message, meta));
        }
    }
};
