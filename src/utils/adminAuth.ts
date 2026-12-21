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
