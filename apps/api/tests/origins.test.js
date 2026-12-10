import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { getAllowedWebOrigins } from '../src/config/origins.js';
import { createApp } from '../src/app.js';

describe('web origin policy', () => {
  it.each(['development', 'test'])('supports both local hostnames in %s', (mode) => {
    expect(getAllowedWebOrigins('http://127.0.0.1:5173', mode)).toEqual([
      'http://127.0.0.1:5173',
      'http://localhost:5173',
    ]);
    expect(getAllowedWebOrigins('http://localhost:5173', mode)).toContain('http://127.0.0.1:5173');
  });

  it('keeps production and non-loopback hosts restricted to the configured origin', () => {
    expect(getAllowedWebOrigins('http://127.0.0.1:5173', 'production')).toEqual([
      'http://127.0.0.1:5173',
    ]);
    expect(getAllowedWebOrigins('https://events.example.com/path', 'development')).toEqual([
      'https://events.example.com',
    ]);
  });

  const app = createApp();
  const csrfToken = 'a'.repeat(48);
  function login(origin, withCsrf = true) {
    const req = request(app).post('/api/v1/auth/login');
    if (origin) req.set('Origin', origin);
    if (withCsrf) req.set('Cookie', `eventora_csrf=${csrfToken}`).set('x-csrf-token', csrfToken);
    return req.send({});
  }

  it.each(['http://127.0.0.1:5173', 'http://localhost:5173'])(
    'accepts CORS and CSRF from %s while retaining token validation',
    async (origin) => {
      const accepted = await login(origin);
      expect(accepted.status).toBe(422);
      expect(accepted.body.error.code).toBe('VALIDATION_ERROR');
      expect(accepted.headers['access-control-allow-origin']).toBe(origin);
      expect(accepted.headers['access-control-allow-credentials']).toBe('true');
      const missingToken = await login(origin, false);
      expect(missingToken.status).toBe(403);
      expect(missingToken.body.error.code).toBe('CSRF_REJECTED');
    },
  );

  it.each([
    undefined,
    'null',
    'https://localhost:5173',
    'http://localhost:5174',
    'http://localhost.evil.example:5173',
    'https://evil.example',
  ])('rejects unapproved origin %s even with a valid CSRF token', async (origin) => {
    const response = await login(origin);
    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('ORIGIN_REJECTED');
    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });
});
