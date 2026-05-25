"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = require("mongoose");
const messageSchema = new mongoose_1.Schema({
    role: { type: String, enum: ['user', 'assistant', 'system'], required: true },
    content: { type: String, required: true },
    metadata: { type: mongoose_1.Schema.Types.Mixed }
}, { timestamps: true });
exports.default = (0, mongoose_1.model)('Message', messageSchema);
