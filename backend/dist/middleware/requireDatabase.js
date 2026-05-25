"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.requireDatabase = void 0;
const db_1 = require("../config/db");
const requireDatabase = (req, res, next) => {
    if ((0, db_1.isDatabaseReady)()) {
        return next();
    }
    const status = (0, db_1.getDatabaseStatus)();
    return res.status(503).json({
        success: false,
        message: 'Database is not connected. Please wait a moment and try again.',
        code: 'DATABASE_UNAVAILABLE',
        database: {
            state: status.stateLabel,
            lastError: status.lastError,
            publicIp: status.publicIp
        }
    });
};
exports.requireDatabase = requireDatabase;
