const rawApiBase = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');

export const API_BASE_URL = rawApiBase;

let inMemoryAuthToken: string | null = null;

// Purge legacy insecure localStorage artifacts from older versions
if (typeof window !== 'undefined') {
  try {
    window.localStorage.removeItem('sams_erp_auth_token_v1');
    window.localStorage.removeItem('sams_erp_browser_accounts_v1');
    window.localStorage.removeItem('sams_india_erp_state_v1');
  } catch {
    // ignore storage access issues
  }
}

export function setInMemoryAuthToken(token: string | null): void {
  inMemoryAuthToken = token && token.trim() ? token.trim() : null;
}

export function getInMemoryAuthToken(): string | null {
  return inMemoryAuthToken;
}

export function clearInMemoryAuthToken(): void {
  inMemoryAuthToken = null;
}

export function getAuthHeaders(extra?: HeadersInit): Headers {
  const headers = new Headers(extra);
  if (!headers.has('X-Requested-With')) {
    headers.set('X-Requested-With', 'XMLHttpRequest');
  }
  if (inMemoryAuthToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${inMemoryAuthToken}`);
  }
  return headers;
}

export function resolveApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) {
    return path;
  }
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return API_BASE_URL ? `${API_BASE_URL}${normalizedPath}` : normalizedPath;
}

export function apiFetch(input: string, init?: RequestInit): Promise<Response> {
  const headers = getAuthHeaders(init?.headers);
  return fetch(resolveApiUrl(input), {
    ...init,
    credentials: init?.credentials ?? 'include',
    headers,
  });
}
