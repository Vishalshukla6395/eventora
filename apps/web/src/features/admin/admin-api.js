import { api, ApiError } from '../../lib/api';

let accessToken = null;
let rotation = null;
let restoration = null;
async function request(path, options = {}, retry = true) {
  const headers = new Headers(options.headers);
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
  if (options.body) headers.set('Content-Type', 'application/json');
  if (options.method && options.method !== 'GET')
    headers.set('x-csrf-token', (await api('/auth/csrf')).csrfToken);
  const response = await fetch(`/api/v1/admin${path}`, {
    ...options,
    headers,
    credentials: 'include',
  });
  if (response.status === 401 && retry && !path.startsWith('/auth/')) {
    await refreshAdmin();
    return request(path, options, false);
  }
  if (response.status === 204) return null;
  const json = await response.json();
  if (!response.ok)
    throw new ApiError(
      response.status,
      json.error?.code,
      json.error?.message || 'Administration request failed',
    );
  return json.data;
}
export function refreshAdmin() {
  rotation ||= (
    navigator.locks ? navigator.locks.request('eventora-admin-refresh', rotateAdmin) : rotateAdmin()
  )
    .catch((error) => {
      accessToken = null;
      window.dispatchEvent(new Event('eventora:admin-session-expired'));
      throw error;
    })
    .finally(() => {
      rotation = null;
    });
  return rotation;
}
async function rotateAdmin() {
  const result = await request('/auth/refresh', { method: 'POST' });
  accessToken = result.accessToken;
  return result.admin;
}
export function restoreAdmin() {
  const restore = async () =>
    (await request('/auth/session')).authenticated ? rotateAdmin() : null;
  restoration ||= (
    navigator.locks ? navigator.locks.request('eventora-admin-refresh', restore) : restore()
  ).finally(() => {
    restoration = null;
  });
  return restoration;
}
export async function loginAdmin(values) {
  const result = await request('/auth/login', { method: 'POST', body: JSON.stringify(values) });
  accessToken = result.accessToken;
  return result.admin;
}
export async function logoutAdmin() {
  await request('/auth/logout', { method: 'POST' });
  accessToken = null;
}
export const adminApi = request;
