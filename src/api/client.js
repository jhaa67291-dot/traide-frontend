const API_BASE = import.meta.env.VITE_API_URL
  ? `${import.meta.env.VITE_API_URL.replace(/\/$/, '')}/v1`
  : '/v1';

let unauthorizedHandler = null;

export function setUnauthorizedHandler(fn) {
  unauthorizedHandler = fn;
}

export class ApiError extends Error {
  constructor(status, code, message, details, requestId) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
    this.requestId = requestId;
  }
}

export async function apiFetch(path, { method = 'GET', body, token, headers = {}, skipAuthRedirect = false } = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = data?.error || {};
    if (res.status === 401 && !skipAuthRedirect && unauthorizedHandler) {
      unauthorizedHandler(err.message || 'Session expired. Please sign in again.');
    }
    throw new ApiError(
      res.status,
      err.code || 'API_ERROR',
      err.message || `Request failed (${res.status})`,
      err.details,
      err.request_id
    );
  }
  return data;
}
