const API = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5001';

let isBackendOnline = false;
let lastChecked = 0;
const CACHE_MS = 30000;

export const checkBackend = async (): Promise<boolean> => {
  const now = Date.now();
  if (now - lastChecked < CACHE_MS) return isBackendOnline;

  try {
    const res = await fetch(`${API}/health`, {
      method: 'GET',
      cache: 'no-store',
      signal: AbortSignal.timeout(4000)
    });
    isBackendOnline = res.ok;
  } catch {
    isBackendOnline = false;
  }

  lastChecked = now;
  return isBackendOnline;
};

export const smartFetch = async (
  endpoint: string,
  options: RequestInit = {}
): Promise<Response> => {
  const target = endpoint.startsWith('http') ? endpoint : `${API}${endpoint}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  const requestOptions: RequestInit = {
    ...options,
    credentials: 'include',
    signal: controller.signal
  };

  try {
    const res = await fetch(target, requestOptions);
    clearTimeout(timeout);
    return res;
  } catch (firstError) {
    clearTimeout(timeout);
    if (endpoint.startsWith('http')) {
      throw firstError;
    }

    const fallbackController = new AbortController();
    const fallbackTimeout = setTimeout(() => fallbackController.abort(), 10000);

    try {
      const proxyRes = await fetch(endpoint, {
        ...options,
        credentials: 'include',
        signal: fallbackController.signal
      });
      clearTimeout(fallbackTimeout);
      return proxyRes;
    } catch {
      clearTimeout(fallbackTimeout);
      throw firstError;
    }
  }
};

export const apiFetch = async <T>(
  endpoint: string,
  method: string = 'GET',
  body?: object,
  headers: HeadersInit = {}
): Promise<T> => {
  const options: RequestInit = {
    method,
    headers: {
      'Content-Type': body ? 'application/json' : 'application/json',
      ...headers
    },
    body: body ? JSON.stringify(body) : undefined
  };

  const res = await smartFetch(endpoint, options);
  const data = await res.json().catch(() => ({} as Record<string, unknown>));
  if (!res.ok) {
    throw new Error((data as any).error || `Request failed: ${res.status}`);
  }
  return data as T;
};
