"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.streamGeminiResponse = exports.callGeminiApi = void 0;
const node_fetch_1 = __importDefault(require("node-fetch"));
const env_1 = require("../config/env");
const getModel = (model) => model || env_1.env.GEMINI_MODEL || 'gemini-2.0-flash';
const buildApiUrl = (model, stream = false) => {
    const action = stream ? 'streamGenerateContent' : 'generateContent';
    const base = env_1.env.GEMINI_API_BASE ||
        'https://generativelanguage.googleapis.com/v1beta';
    return `${base}/models/${model}:${action}${stream ? '?alt=sse' : ''}`;
};
const toGeminiContents = (messages) => messages.map((message) => ({
    role: message.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: message.content }]
}));
const callGeminiApi = async (messages, model) => {
    if (!env_1.env.GEMINI_API_KEY) {
        return {
            text: 'Gemini API key is not configured. Set GEMINI_API_KEY in backend/.env',
            raw: null
        };
    }
    const resolvedModel = getModel(model);
    const url = `${buildApiUrl(resolvedModel)}?key=${encodeURIComponent(env_1.env.GEMINI_API_KEY)}`;
    const response = await (0, node_fetch_1.default)(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: toGeminiContents(messages) })
    });
    if (!response.ok) {
        const errorBody = await response.text();
        throw new Error(`Gemini request failed: ${response.status} ${errorBody}`);
    }
    const data = (await response.json());
    const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') || '';
    return { text, raw: data };
};
exports.callGeminiApi = callGeminiApi;
const streamGeminiResponse = async (messages, onChunk, model) => {
    if (!env_1.env.GEMINI_API_KEY) {
        onChunk('Gemini API key is not configured. Set GEMINI_API_KEY in backend/.env');
        return;
    }
    const resolvedModel = getModel(model);
    const url = `${buildApiUrl(resolvedModel, true)}&key=${encodeURIComponent(env_1.env.GEMINI_API_KEY)}`;
    try {
        const response = await (0, node_fetch_1.default)(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ contents: toGeminiContents(messages) })
        });
        if (response.ok && response.body) {
            let buffer = '';
            for await (const chunk of response.body) {
                buffer += chunk.toString();
                const lines = buffer.split('\n');
                buffer = lines.pop() ?? '';
                for (const line of lines) {
                    if (!line.startsWith('data:'))
                        continue;
                    const jsonStr = line.replace(/^data:\s*/, '').trim();
                    if (!jsonStr || jsonStr === '[DONE]')
                        continue;
                    try {
                        const parsed = JSON.parse(jsonStr);
                        const piece = parsed?.candidates?.[0]?.content?.parts?.[0]?.text;
                        if (piece)
                            onChunk(piece);
                    }
                    catch {
                        // skip malformed SSE lines
                    }
                }
            }
            return;
        }
    }
    catch {
        // fall through to non-streaming fallback
    }
    const result = await (0, exports.callGeminiApi)(messages, resolvedModel);
    const words = result.text.split(/(\s+)/);
    for (const word of words) {
        onChunk(word);
        await new Promise((r) => setTimeout(r, 12));
    }
};
exports.streamGeminiResponse = streamGeminiResponse;
