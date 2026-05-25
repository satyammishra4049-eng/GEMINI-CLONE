"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = require("mongoose");
const promptSchema = new mongoose_1.Schema({
    user: { type: mongoose_1.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true },
    description: { type: String },
    payload: { type: String, required: true }
}, { timestamps: true });
exports.default = (0, mongoose_1.model)('Prompt', promptSchema);
