import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import mongoose from 'mongoose';
import { z } from 'zod';
import { loginSchema } from '@eventora/shared';
import { env } from '../../config/env.js';
import { AppError } from '../../errors/app-error.js';
import { paginationSchema, pageResult, escapeRegex, param } from '../../middleware/http.js';
import { OrganizationModel } from '../organizations/organization.model.js';
import { EventModel } from '../events/event.model.js';
import { RegistrationModel } from '../registrations/registration.model.js';
import { SessionModel } from '../auth/session.model.js';
import { AuditLogModel, AdminSessionModel, AdminModel } from './admin.model.js';
import { hashToken } from '../auth/auth.service.js';
import {
  adminLogin,
  adminRefresh,
  adminLogout,
  authenticateAdmin,
  requireAdminRole,
} from './admin.auth.js';

export const adminRoutes = Router();
adminRoutes.use((_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});
adminRoutes.use(
  '/auth',
  rateLimit({
    windowMs: 15 * 60000,
    limit: env.NODE_ENV === 'test' ? 1000 : 40,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: { code: 'RATE_LIMITED', message: 'Too many attempts. Try again later.' } },
  }),
);
adminRoutes.post('/auth/login', async (req, res) =>
  res.json({ data: await adminLogin(loginSchema.parse(req.body), res) }),
);
adminRoutes.get('/auth/session', async (req, res) => {
  const secret = req.cookies?.eventora_admin_refresh;
  const session =
    typeof secret === 'string' &&
    /^[a-f0-9]{96}$/.test(secret) &&
    (await AdminSessionModel.findOne({
      tokenHash: hashToken(secret),
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    }));
  const authenticated = !!(
    session && (await AdminModel.exists({ _id: session.adminId, active: true }))
  );
  res.json({ data: { authenticated } });
});
adminRoutes.post('/auth/refresh', async (req, res) =>
  res.json({ data: await adminRefresh(req, res) }),
);
adminRoutes.post('/auth/logout', async (req, res) => {
  await adminLogout(req, res);
  res.status(204).end();
});
adminRoutes.use(authenticateAdmin);
adminRoutes.get('/me', (req, res) => res.json({ data: req.admin }));
adminRoutes.get('/overview', async (_req, res) => {
  const [organizations, suspendedOrganizations, events, registrations, takenDownEvents] =
    await Promise.all([
      OrganizationModel.countDocuments(),
      OrganizationModel.countDocuments({ status: 'suspended' }),
      EventModel.countDocuments(),
      RegistrationModel.countDocuments(),
      EventModel.countDocuments({ moderationStatus: 'taken_down' }),
    ]);
  res.json({
    data: { organizations, suspendedOrganizations, events, registrations, takenDownEvents },
  });
});
async function page(model, filter, q, select) {
  const [items, total] = await Promise.all([
    model
      .find(filter)
      .select(select)
      .sort({ createdAt: -1, _id: -1 })
      .skip((q.page - 1) * q.pageSize)
      .limit(q.pageSize)
      .lean(),
    model.countDocuments(filter),
  ]);
  return pageResult(items, total, q.page, q.pageSize);
}
adminRoutes.get('/organizations', async (req, res) => {
  const q = paginationSchema
    .extend({ status: z.enum(['all', 'active', 'suspended']).default('all') })
    .parse(req.query);
  const filter = {
    ...(q.status !== 'all'
      ? { status: q.status === 'active' ? { $ne: 'suspended' } : 'suspended' }
      : {}),
    ...(q.search
      ? { $or: ['name', 'email'].map((key) => ({ [key]: new RegExp(escapeRegex(q.search), 'i') })) }
      : {}),
  };
  res.json({
    data: await page(OrganizationModel, filter, q, '-passwordHash -registrationFence -__v'),
  });
});
adminRoutes.get('/events', async (req, res) => {
  const q = paginationSchema
    .extend({ moderationStatus: z.enum(['all', 'clear', 'taken_down']).default('all') })
    .parse(req.query);
  const filter = {
    ...(q.moderationStatus === 'all'
      ? {}
      : {
          moderationStatus: q.moderationStatus === 'clear' ? { $ne: 'taken_down' } : 'taken_down',
        }),
    ...(q.search ? { name: new RegExp(escapeRegex(q.search), 'i') } : {}),
  };
  const data = await page(EventModel, filter, q, '-form -landing -__v');
  data.items = await EventModel.populate(data.items, {
    path: 'organizationId',
    select: 'name email status',
  });
  res.json({ data });
});
adminRoutes.get('/audit', async (req, res) => {
  const q = paginationSchema.parse(req.query);
  res.json({ data: await page(AuditLogModel, {}, q, '-__v') });
});
const reason = z.string().trim().min(10, 'Explain the reason in at least 10 characters').max(1000);
adminRoutes.patch(
  '/organizations/:organizationId/status',
  requireAdminRole('owner'),
  async (req, res) => {
    const input = z
      .object({ status: z.enum(['active', 'suspended']), reason })
      .strict()
      .parse(req.body);
    const id = param(req, 'organizationId');
    const organization = await mongoose.connection.transaction(async (session) => {
      const org = await OrganizationModel.findById(id).session(session);
      if (!org) throw new AppError(404, 'ORGANIZATION_NOT_FOUND', 'Organization not found');
      const before = org.status || 'active';
      org.status = input.status;
      org.suspensionReason = input.status === 'suspended' ? input.reason : '';
      await org.save({ session });
      if (input.status === 'suspended')
        await SessionModel.updateMany(
          { organizationId: id, revokedAt: null },
          { $set: { revokedAt: new Date() } },
          { session },
        );
      await AuditLogModel.create(
        [
          {
            adminId: req.admin.id,
            actorName: req.admin.name,
            targetId: id,
            action: 'organization.status',
            reason: input.reason,
            before,
            after: input.status,
          },
        ],
        { session },
      );
      return org;
    });
    res.json({ data: organization });
  },
);
adminRoutes.patch(
  '/events/:eventId/moderation',
  requireAdminRole('owner', 'moderator'),
  async (req, res) => {
    const input = z
      .object({ status: z.enum(['clear', 'taken_down']), reason })
      .strict()
      .parse(req.body);
    const id = param(req, 'eventId');
    const event = await mongoose.connection.transaction(async (session) => {
      const e = await EventModel.findById(id).session(session);
      if (!e) throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
      const before = e.moderationStatus || 'clear';
      e.moderationStatus = input.status;
      e.moderationReason = input.reason;
      e.revision += 1;
      await e.save({ session });
      await AuditLogModel.create(
        [
          {
            adminId: req.admin.id,
            actorName: req.admin.name,
            targetId: id,
            action: 'event.moderation',
            reason: input.reason,
            before,
            after: input.status,
          },
        ],
        { session },
      );
      return e;
    });
    res.json({ data: event });
  },
);
