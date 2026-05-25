import fetch from 'node-fetch';
import { env } from '../config/env';

export interface GeminiMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

const getModel = (model?: string) => model || env.GEMINI_MODEL || 'gemini-2.0-flash';

const buildApiUrl = (model: string, stream = false) => {
  const action = stream ? 'streamGenerateContent' : 'generateContent';
  const base =
    env.GEMINI_API_BASE ||
    'https://generativelanguage.googleapis.com/v1beta';
  return `${base}/models/${model}:${action}${stream ? '?alt=sse' : ''}`;
};

const toGeminiContents = (messages: GeminiMessage[]) =>
  messages.map((message) => ({
    role: message.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: message.content }]
  }));

export const callGeminiApi = async (messages: GeminiMessage[], model?: string) => {
  if (!env.GEMINI_API_KEY) {
    return {
      text: 'Gemini API key is not configured. Set GEMINI_API_KEY in backend/.env',
      raw: null
    };
  }

  const resolvedModel = getModel(model);
  const url = `${buildApiUrl(resolvedModel)}?key=${encodeURIComponent(env.GEMINI_API_KEY)}`;

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contents: toGeminiContents(messages) })
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`Gemini request failed: ${response.status} ${errorBody}`);
  }

  const data = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };

  const text =
    data?.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') || '';

  return { text, raw: data };
};

export const streamGeminiResponse = async (
  messages: GeminiMessage[],
  onChunk: (chunk: string) => void,
  model?: string
) => {
  if (!env.GEMINI_API_KEY) {
    onChunk('Gemini API key is not configured. Set GEMINI_API_KEY in backend/.env');
    return;
  }

  const resolvedModel = getModel(model);
  const url = `${buildApiUrl(resolvedModel, true)}&key=${encodeURIComponent(env.GEMINI_API_KEY)}`;

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: toGeminiContents(messages) })
    });

    if (response.ok && response.body) {
      let buffer = '';
      for await (const chunk of response.body as AsyncIterable<Buffer>) {
        buffer += chunk.toString();
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';
        for (const line of lines) {
          if (!line.startsWith('data:')) continue;
          const jsonStr = line.replace(/^data:\s*/, '').trim();
          if (!jsonStr || jsonStr === '[DONE]') continue;
          try {
            const parsed = JSON.parse(jsonStr) as {
              candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
            };
            const piece = parsed?.candidates?.[0]?.content?.parts?.[0]?.text;
            if (piece) onChunk(piece);
          } catch {
            // skip malformed SSE lines
          }
        }
      }
      return;
    }
  } catch {
    // fall through to non-streaming fallback
  }

  const result = await callGeminiApi(messages, resolvedModel);
  const words = result.text.split(/(\s+)/);
  for (const word of words) {
    onChunk(word);
    await new Promise((r) => setTimeout(r, 12));
  }
};
