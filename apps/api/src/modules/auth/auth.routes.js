import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { randomBytes } from 'node:crypto';
import bcrypt from 'bcrypt';
import { organizationSchema, loginSchema } from '@eventora/shared';
import { env } from '../../config/env.js';
import { authenticate, tenant } from '../../middleware/auth.js';
import { OrganizationModel } from '../organizations/organization.model.js';
import { checkPassword, createSession, refreshSession, revokeSession } from './auth.service.js';
import { hashToken } from './auth.service.js';
import { SessionModel } from './session.model.js';
export const authRoutes = Router();
authRoutes.get('/session', async (req, res) => {
  const token = req.cookies?.eventora_refresh;
  const active =
    typeof token === 'string' &&
    /^[a-f0-9]{96}$/.test(token) &&
    (await SessionModel.exists({
      tokenHash: hashToken(token),
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    }));
  res.setHeader('Cache-Control', 'no-store');
  res.json({ data: { authenticated: Boolean(active) } });
});
authRoutes.get('/csrf', (req, res) => {
  const existing = req.cookies?.eventora_csrf;
  const token =
    typeof existing === 'string' && /^[a-f0-9]{48}$/.test(existing)
      ? existing
      : randomBytes(24).toString('hex');
  res.cookie('eventora_csrf', token, {
    httpOnly: false,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    path: '/',
  });
  res.setHeader('Cache-Control', 'no-store');
  res.json({ data: { csrfToken: token } });
});
authRoutes.use(
  ['/login', '/signup'],
  rateLimit({
    windowMs: 15 * 60000,
    limit: env.NODE_ENV === 'test' ? 1000 : 40,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: {
      error: { code: 'RATE_LIMITED', message: 'Too many attempts. Please try again later.' },
    },
  }),
);
authRoutes.use(
  '/refresh',
  rateLimit({
    windowMs: 60000,
    limit: env.NODE_ENV === 'test' ? 1000 : 60,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: {
      error: { code: 'RATE_LIMITED', message: 'Too many session refreshes. Please wait a moment.' },
    },
  }),
);
authRoutes.post('/signup', async (req, res) => {
  const { password, ...data } = organizationSchema.parse(req.body);
  const org = await OrganizationModel.create({
    ...data,
    passwordHash: await bcrypt.hash(password, 12),
  });
  const accessToken = await createSession(org.id, res);
  res.status(201).json({ data: { accessToken, organization: { _id: org.id, ...data } } });
});
authRoutes.post('/login', async (req, res) => {
  const data = loginSchema.parse(req.body);
  const org = await checkPassword(data.email, data.password);
  const accessToken = await createSession(org.id, res);
  res.json({
    data: {
      accessToken,
      organization: {
        _id: org.id,
        name: org.name,
        email: org.email,
        phone: org.phone,
        logo: org.logo,
        description: org.description,
      },
    },
  });
});
authRoutes.post('/refresh', async (req, res) => {
  res.json({ data: await refreshSession(req, res) });
});
authRoutes.post('/logout', async (req, res) => {
  await revokeSession(req, res);
  res.status(204).end();
});
authRoutes.get('/me', authenticate, async (req, res) => {
  res.json({ data: await OrganizationModel.findById(tenant(req)) });
});
