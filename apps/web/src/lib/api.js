const base = import.meta.env.VITE_API_URL || '/api/v1';
let accessToken = null;
let csrfToken = null;
let refreshPromise = null;
let csrfPromise = null;
let restoration = null;
export class ApiError extends Error {
  status;
  code;
  issues;
  constructor(status, code, message, issues) {
    super(message);
    this.status = status;
    this.code = code;
    this.issues = issues;
  }
}
export function setToken(value) {
  accessToken = value;
}
async function csrf() {
  if (csrfToken) return csrfToken;
  csrfPromise ||= fetch(`${base}/auth/csrf`, { credentials: 'include' })
    .then(async (r) => {
      if (!r.ok) throw new Error('Unable to establish a secure connection');
      const json = await r.json();
      csrfToken = json.data.csrfToken;
      return csrfToken;
    })
    .finally(() => {
      csrfPromise = null;
    });
  return csrfPromise;
}
async function rotateRefresh() {
  const token = await csrf();
  const r = await fetch(`${base}/auth/refresh`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'x-csrf-token': token },
  });
  const json = await r.json();
  if (!r.ok) {
    accessToken = null;
    throw new ApiError(r.status, json.error?.code, json.error?.message || 'Please sign in again');
  }
  accessToken = json.data.accessToken;
  return json.data;
}
export async function refreshAuth() {
  // Serialize refresh requests between tabs so rotation does not trigger reuse detection.
  refreshPromise ||= (
    navigator.locks
      ? navigator.locks.request('eventora-session-refresh', rotateRefresh)
      : rotateRefresh()
  ).finally(() => {
    refreshPromise = null;
  });
  return refreshPromise;
}
export function restoreAuth() {
  const restore = async () => ((await api('/auth/session')).authenticated ? rotateRefresh() : null);
  // Checking and rotating must share the lock. A concurrent GET with the old
  // cookie can otherwise report false after another tab has already rotated it.
  restoration ||= (
    navigator.locks ? navigator.locks.request('eventora-session-refresh', restore) : restore()
  ).finally(() => {
    restoration = null;
  });
  return restoration;
}
export async function api(path, options = {}, retry = true) {
  const headers = new Headers(options.headers);
  if (options.body && !(options.body instanceof FormData))
    headers.set('Content-Type', 'application/json');
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
  if (options.method && !['GET', 'HEAD'].includes(options.method))
    headers.set('x-csrf-token', await csrf());
  const response = await fetch(`${base}${path}`, { ...options, headers, credentials: 'include' });
  if (
    response.status === 401 &&
    retry &&
    !path.startsWith('/auth/') &&
    !path.startsWith('/public/')
  ) {
    try {
      await refreshAuth();
    } catch {
      window.dispatchEvent(new Event('eventora:session-expired'));
      throw new ApiError(401, 'SESSION_EXPIRED', 'Your session expired. Please sign in again.');
    }
    return api(path, options, false);
  }
  if (response.status === 204) return undefined;
  if (
    response.ok &&
    (response.headers.get('content-type')?.includes('text/csv') ||
      response.headers.get('content-type')?.includes('application/octet-stream'))
  )
    return await response.blob();
  const json = await response.json().catch(() => ({}));
  if (!response.ok)
    throw new ApiError(
      response.status,
      json.error?.code || 'REQUEST_FAILED',
      json.error?.message || 'Unable to complete this request',
      json.error?.issues,
    );
  return json.data;
}
export const jsonBody = (value) => JSON.stringify(value);
export function queryString(values) {
  return new URLSearchParams(
    Object.entries(values)
      .filter(([, v]) => v !== '' && v !== undefined)
      .map(([k, v]) => [k, String(v)]),
  ).toString();
}
export function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export const publicApiBase = base;
