"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.streamResponse = exports.pinChat = exports.deleteChat = exports.getChat = exports.getChats = exports.createChat = void 0;
const Chat_1 = __importDefault(require("../models/Chat"));
const geminiService_1 = require("../services/geminiService");
const createChat = async (req, res, next) => {
    try {
        const { prompt, model, assistant } = req.body;
        if (!prompt) {
            return res.status(400).json({ success: false, message: 'Prompt is required' });
        }
        const messages = [{ role: 'user', content: prompt }];
        if (assistant) {
            messages.push({ role: 'assistant', content: assistant });
        }
        const chat = await Chat_1.default.create({
            title: prompt.slice(0, 40),
            user: req.user._id,
            messages,
            model: model || 'gemini-pro'
        });
        res.status(201).json({ success: true, chat });
    }
    catch (error) {
        next(error);
    }
};
exports.createChat = createChat;
const getChats = async (req, res, next) => {
    try {
        const chats = await Chat_1.default.find({ user: req.user._id }).sort({ pinned: -1, updatedAt: -1 });
        res.json({ success: true, chats });
    }
    catch (error) {
        next(error);
    }
};
exports.getChats = getChats;
const getChat = async (req, res, next) => {
    try {
        const chat = await Chat_1.default.findOne({ _id: req.params.id, user: req.user._id });
        if (!chat) {
            return res.status(404).json({ success: false, message: 'Chat not found' });
        }
        res.json({ success: true, chat });
    }
    catch (error) {
        next(error);
    }
};
exports.getChat = getChat;
const deleteChat = async (req, res, next) => {
    try {
        await Chat_1.default.findOneAndDelete({ _id: req.params.id, user: req.user._id });
        res.json({ success: true, message: 'Chat deleted' });
    }
    catch (error) {
        next(error);
    }
};
exports.deleteChat = deleteChat;
const pinChat = async (req, res, next) => {
    try {
        const chat = await Chat_1.default.findOneAndUpdate({ _id: req.params.id, user: req.user._id }, { pinned: req.body.pinned }, { new: true });
        res.json({ success: true, chat });
    }
    catch (error) {
        next(error);
    }
};
exports.pinChat = pinChat;
const streamResponse = async (req, res, next) => {
    try {
        const { messages, model } = req.body;
        if (!messages?.length) {
            return res.status(400).json({ success: false, message: 'Messages are required' });
        }
        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache');
        res.flushHeaders();
        await (0, geminiService_1.streamGeminiResponse)(messages, (chunk) => {
            res.write(`data: ${chunk}\n\n`);
        }, model);
        res.write('event: done\ndata: done\n\n');
        res.end();
    }
    catch (error) {
        next(error);
    }
};
exports.streamResponse = streamResponse;
