import { ChatMessage, ChatSummary, UserProfile } from '../store/useChatStore';
import { apiFetch, smartFetch } from '../lib/connection';

export const TOKEN_STORAGE_KEY = 'gemini_auth_token';
export const USER_STORAGE_KEY = 'gemini_auth_user';

const BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  process.env.REACT_APP_API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  'http://localhost:5001';

export const checkBackendHealth = async (): Promise<boolean> => {
  try {
    const res = await smartFetch('/health', {
      method: 'GET',
      cache: 'no-store'
    });
    return res.ok;
  } catch {
    return false;
  }
};

export class ApiAuthError extends Error {
  code?: string;
  status: number;

  constructor(message: string, status = 401, code?: string) {
    super(message);
    this.name = 'ApiAuthError';
    this.status = status;
    this.code = code;
  }
}

export const getStoredToken = (): string | null => {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(TOKEN_STORAGE_KEY);
};

export const setStoredToken = (token: string | null) => {
  if (typeof window === 'undefined') return;
  if (token) localStorage.setItem(TOKEN_STORAGE_KEY, token);
  else localStorage.removeItem(TOKEN_STORAGE_KEY);
};

export const getStoredUser = (): UserProfile | null => {
  if (typeof window === 'undefined') return null;
  const raw = localStorage.getItem(USER_STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as UserProfile;
  } catch {
    return null;
  }
};

export const setStoredUser = (user: UserProfile | null) => {
  if (typeof window === 'undefined') return;
  if (!user) {
    localStorage.removeItem(USER_STORAGE_KEY);
    return;
  }
  localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
};

const buildHeaders = (init?: RequestInit, json = true): Headers => {
  const headers = new Headers(init?.headers);
  if (json && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const token = getStoredToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);
  return headers;
};

async function fetchJson<T>(input: RequestInfo, init?: RequestInit): Promise<T> {
  try {
    const url = typeof input === 'string' ? input : input.toString();
    const res = await smartFetch(url, {
      ...init,
      headers: buildHeaders(init),
      credentials: 'include'
    });

    const payload = await res.json().catch(() => ({} as Record<string, unknown>));

    if (res.status === 401) {
      setStoredToken(null);
      throw new ApiAuthError(
        (payload.message as string) || 'Authentication required',
        401,
        payload.code as string | undefined
      );
    }

    if (!res.ok) {
      throw new Error((payload.message as string) || 'Request failed');
    }

    return payload as T;
  } catch (err) {
    if (err instanceof Error && err.message === 'REQUEST_TIMEOUT') {
      throw new Error('⏱️ Request timed out. Please check your connection.');
    }
    throw err;
  }
}

export type AuthResponse = {
  success: boolean;
  token?: string;
  user?: UserProfile;
  message?: string;
  requiresVerification?: boolean;
  devCode?: string;
  code?: string;
};

export const api = {
  baseUrl: BASE_URL,
  loginUrl: `${BASE_URL}/auth/google`,

  register: (name: string, email: string, password: string, phone?: string) =>
    fetchJson<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password, phone })
    }),

  login: async (email: string, password: string) => {
    const payload = await fetchJson<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
    if (payload.token) setStoredToken(payload.token);
    return payload;
  },

  sendVerificationCode: (email: string) =>
    fetchJson<{ success: boolean; message: string; devCode?: string }>('/auth/send-code', {
      method: 'POST',
      body: JSON.stringify({ email })
    }),

  verifyEmail: (email: string, code: string) =>
    fetchJson<AuthResponse>('/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ email, code })
    }),

  getAuthUser: () => fetchJson<{ success: boolean; user: UserProfile }>('/auth/me'),

  getChats: () => fetchJson<{ success: boolean; chats: ChatSummary[] }>('/api/chats'),

  createChat: (prompt: string, model: string, assistant?: string) =>
    fetchJson<{ success: boolean; chat: ChatSummary }>('/api/chats', {
      method: 'POST',
      body: JSON.stringify({ prompt, model, assistant })
    }),

  streamResponse: async (
    messages: ChatMessage[],
    model: string,
    onChunk: (chunk: string) => void
  ) => {
    const res = await smartFetch('/api/chats/stream', {
      method: 'POST',
      credentials: 'include',
      headers: buildHeaders(undefined),
      body: JSON.stringify({ messages, model })
    });

    if (res.status === 401) {
      setStoredToken(null);
      throw new ApiAuthError('Authentication required', 401);
    }
    if (!res.ok) {
      const payload = await res.json().catch(() => ({}));
      throw new Error((payload as any).message || 'Streaming failed');
    }
    if (!res.body) throw new Error('No streaming body available');

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n\n');
      buffer = lines.pop() ?? '';
      for (const line of lines) {
        if (!line.trim()) continue;
        const match = line.match(/^data:\s*(.*)$/);
        if (match) {
          const payload = match[1];
          if (payload === 'done') return;
          onChunk(payload);
        }
      }
    }
  },

  getProfile: () => fetchJson<{ success: boolean; user: UserProfile }>('/api/users/profile'),

  updatePreferences: (theme: 'light' | 'dark', language: string) =>
    fetchJson<{ success: boolean; user: UserProfile }>('/api/users/preferences', {
      method: 'PATCH',
      body: JSON.stringify({ theme, language })
    }),

  uploadFile: async (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    const headers = buildHeaders(undefined, false);
    const res = await smartFetch('/api/files/upload', {
      method: 'POST',
      credentials: 'include',
      headers,
      body: formData
    });
    if (res.status === 401) {
      setStoredToken(null);
      throw new ApiAuthError('Authentication required', 401);
    }
    if (!res.ok) {
      const payload = await res.json().catch(() => ({}));
      throw new Error((payload as any).message || 'Upload failed');
    }
    return res.json() as Promise<{ success: boolean; file: unknown }>;
  },

  logout: () => fetchJson<{ success: boolean; message: string }>('/auth/logout', { method: 'POST' })
};
