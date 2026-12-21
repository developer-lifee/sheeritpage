export function getAdminToken(): string {
  if (typeof window === 'undefined') return '';
  return (localStorage.getItem('ticket_agent_token') || '').trim();
}

export function getAdminAuthHeaders(includeJson = true): Record<string, string> {
  const headers: Record<string, string> = {};
  if (includeJson) headers['Content-Type'] = 'application/json';
  const token = getAdminToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;
  return headers;
}

let interceptorInstalled = false;

/**
 * Interceptor ligero que adjunta Authorization: Bearer <token> automáticamente
 * a todas las llamadas /api/admin/* cuando existe una sesión JWT activa.
 */
export function installAdminFetchInterceptor(): void {
  if (interceptorInstalled || typeof window === 'undefined' || typeof window.fetch !== 'function') return;
  interceptorInstalled = true;
  const nativeFetch = window.fetch.bind(window);

  window.fetch = (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    try {
      const urlStr = typeof input === 'string'
        ? input
        : (input instanceof URL ? input.toString() : input.url);
      if (urlStr.includes('/api/admin/') && !urlStr.includes('/api/admin/login')) {
        const token = getAdminToken();
        if (token) {
          const headers = new Headers(init?.headers || (input instanceof Request ? input.headers : undefined));
          if (!headers.has('Authorization')) {
            headers.set('Authorization', `Bearer ${token}`);
          }
          return nativeFetch(input, { ...init, headers });
        }
      }
    } catch {
      // Fallback transparente si algo falla al leer headers
    }
    return nativeFetch(input, init);
  };
}
