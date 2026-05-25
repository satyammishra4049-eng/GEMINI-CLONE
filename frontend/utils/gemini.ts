const GEMINI_API_KEY = process.env.NEXT_PUBLIC_GEMINI_API_KEY;

export interface ChatMessage {
  role: 'user' | 'assistant';
  parts: [{ text: string }];
}

const getApiKey = () => {
  if (!GEMINI_API_KEY || GEMINI_API_KEY === '' || /your[_-]?gemini[_-]?api[_-]?key/i.test(GEMINI_API_KEY)) {
    throw new Error('MISSING_API_KEY');
  }
  return GEMINI_API_KEY;
};

export const sendMessage = async (
  message: string,
  history: ChatMessage[] = [],
  model = 'gemini-flash-latest'
): Promise<string> => {
  const apiKey = getApiKey();
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [
          ...history,
          {
            role: 'user',
            parts: [{ text: message }]
          }
        ],
        generationConfig: {
          temperature: 0.9,
          topK: 1,
          topP: 1,
          maxOutputTokens: 1024
        },
        safetySettings: [
          {
            category: 'HARM_CATEGORY_HARASSMENT',
            threshold: 'BLOCK_MEDIUM_AND_ABOVE'
          },
          {
            category: 'HARM_CATEGORY_HATE_SPEECH',
            threshold: 'BLOCK_MEDIUM_AND_ABOVE'
          }
        ]
      })
    });

    clearTimeout(timeout);

    if (!response.ok) {
      const err = await response.json().catch(() => ({} as Record<string, any>));
      if (response.status === 400) throw new Error('INVALID_REQUEST');
      if (response.status === 403) throw new Error('INVALID_API_KEY');
      if (response.status === 429) throw new Error('RATE_LIMITED');
      if (response.status >= 500) throw new Error('GEMINI_SERVER_ERROR');
      throw new Error(err.error?.message || 'GEMINI_ERROR');
    }

    const data = await response.json();
    const text =
      data?.candidates?.[0]?.content?.parts?.[0]?.text ||
      data?.candidates?.[0]?.content?.text ||
      data?.candidates?.[0]?.output ||
      '';

    if (!text) {
      throw new Error('EMPTY_RESPONSE');
    }

    return text;
  } catch (err: any) {
    clearTimeout(timeout);
    if (err.name === 'AbortError') {
      throw new Error('REQUEST_TIMEOUT');
    }
    if (err.message === 'Failed to fetch' || err.message === 'Network request failed') {
      throw new Error('NETWORK_ERROR');
    }
    throw err;
  }
};

export const getGeminiError = (err: Error): string => {
  switch (err.message) {
    case 'MISSING_API_KEY':
      return '🔑 Gemini API key is missing or invalid. Add NEXT_PUBLIC_GEMINI_API_KEY to .env.local';
    case 'INVALID_API_KEY':
      return '🔑 Invalid Gemini API key. Get a free key at https://aistudio.google.com/app/apikey';
    case 'RATE_LIMITED':
      return '⏱️ Too many requests. Please wait a moment and try again.';
    case 'REQUEST_TIMEOUT':
      return '⏱️ Request timed out. Please check your internet connection.';
    case 'GEMINI_SERVER_ERROR':
      return '🔴 Gemini servers are unavailable. Please try again later.';
    case 'EMPTY_RESPONSE':
      return '⚠️ Gemini returned an empty response. Please try again.';
    case 'NETWORK_ERROR':
      return '⚠️ Network error. Check your API key or internet connection.';
    case 'INVALID_REQUEST':
      return '⚠️ Invalid request. Please try again with a simpler prompt.';
    default:
      return `⚠️ ${err.message || 'Something went wrong. Please try again.'}`;
  }
};
