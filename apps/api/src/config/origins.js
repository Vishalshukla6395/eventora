import { env } from './env.js';

export function getAllowedWebOrigins(webUrl = env.WEB_URL, nodeEnv = env.NODE_ENV) {
  const url = new URL(webUrl);
  const origins = [url.origin];
  if (nodeEnv !== 'production' && ['localhost', '127.0.0.1'].includes(url.hostname)) {
    url.hostname = url.hostname === 'localhost' ? '127.0.0.1' : 'localhost';
    origins.push(url.origin);
  }
  return origins;
}
