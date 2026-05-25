"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = require("mongoose");
const chatSchema = new mongoose_1.Schema({
    title: { type: String, required: true },
    user: { type: mongoose_1.Schema.Types.ObjectId, ref: 'User', required: true },
    messages: { type: [Object], default: [] },
    model: { type: String, default: 'gemini-pro' },
    pinned: { type: Boolean, default: false }
}, { timestamps: true });
exports.default = (0, mongoose_1.model)('Chat', chatSchema);
