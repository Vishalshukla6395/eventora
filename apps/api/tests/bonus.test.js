import { beforeAll, afterAll, afterEach, describe, it, expect, vi } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import request from 'supertest';
import bcrypt from 'bcrypt';
import { randomUUID } from 'node:crypto';
import { Writable } from 'node:stream';
import { readFile, access, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { v2 as cloudinary } from 'cloudinary';
import { eventInputSchema, defaultForm, answersSchema, formSchema } from '@eventora/shared';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { AdminModel, AdminSessionModel, AuditLogModel } from '../src/modules/admin/admin.model.js';
import { OrganizationModel } from '../src/modules/organizations/organization.model.js';
import { EventModel } from '../src/modules/events/event.model.js';
import { TicketModel } from '../src/modules/tickets/ticket.model.js';
import { RegistrationModel } from '../src/modules/registrations/registration.model.js';
import { RegistrationFileModel } from '../src/modules/uploads/upload.model.js';
import { cleanupExpiredFiles, uploadDirectory } from '../src/modules/uploads/upload.service.js';
import { mediaDirectory } from '../src/modules/media/media.routes.js';
const app = createApp(),
  origin = 'http://127.0.0.1:5173';
const password = 'Test-privileged-password-99';
const pdf = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\n%%EOF\n');
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGOI8LgJAAJ1AXrGrOCkAAAAAElFTkSuQmCC',
  'base64',
);
let replica, owner, moderator, auditor, org, foreign;
async function actor(role, hash) {
  const email = `${role}-${randomUUID()}@example.com`;
  const model = await AdminModel.create({ name: role, email, passwordHash: hash, role });
  const agent = request.agent(app),
    csrf = (await agent.get('/api/v1/auth/csrf')).body.data.csrfToken;
  const login = await agent
    .post('/api/v1/admin/auth/login')
    .set('Origin', origin)
    .set('x-csrf-token', csrf)
    .send({ email, password });
  expect(login.status).toBe(200);
  return {
    model,
    agent,
    csrf,
    token: login.body.data.accessToken,
    cookie: login.headers['set-cookie'].find((value) =>
      value.startsWith('eventora_admin_refresh='),
    ),
  };
}
async function organization() {
  const email = `${randomUUID()}@example.com`,
    agent = request.agent(app),
    csrf = (await agent.get('/api/v1/auth/csrf')).body.data.csrfToken;
  const response = await agent
    .post('/api/v1/auth/signup')
    .set('Origin', origin)
    .set('x-csrf-token', csrf)
    .send({ name: 'Bonus test workspace', email, password, phone: '+919999999999', role: 'owner' });
  expect(response.status).toBe(201);
  return {
    agent,
    csrf,
    token: response.body.data.accessToken,
    id: response.body.data.organization._id,
    email,
  };
}
function call(actor, method, path, body) {
  const req = actor.agent[method](`/api/v1${path}`)
    .set('Origin', origin)
    .set('x-csrf-token', actor.csrf)
    .set('Authorization', `Bearer ${actor.token}`);
  return body === undefined ? req : req.send(body);
}
async function event(extra = {}) {
  const input = eventInputSchema.parse({
    name: 'Verified bonus event',
    startsAt: new Date(Date.now() + 86400000).toISOString(),
    endsAt: new Date(Date.now() + 172800000).toISOString(),
    organizerName: 'Test studio',
    contactEmail: 'team@example.com',
    venue: 'Test venue',
    capacity: 50,
    ...extra,
  });
  const e = await EventModel.create({
    ...input,
    organizationId: org.id,
    slug: `bonus-${randomUUID()}`,
    status: 'published',
  });
  const ticket = await TicketModel.create({
    organizationId: org.id,
    eventId: e._id,
    name: 'General',
    capacity: 50,
  });
  return { e, ticket };
}
function data(ticket, answers = {}) {
  return {
    ticketId: String(ticket._id),
    idempotencyKey: randomUUID(),
    answers: { fullName: 'File Visitor', email: `${randomUUID()}@example.com`, ...answers },
  };
}
function publicPost(actor, e, input) {
  return call(actor, 'post', `/public/events/${e.slug}/registrations`, input);
}
function upload(
  actor,
  e,
  field = 'attachment',
  buffer = pdf,
  filename = 'proof.pdf',
  contentType = 'application/pdf',
) {
  return actor.agent
    .post(`/api/v1/public/events/${e.slug}/files/${field}`)
    .set('Origin', origin)
    .set('x-csrf-token', actor.csrf)
    .attach('file', buffer, { filename, contentType });
}
const fileForm = () => [
  ...defaultForm(),
  {
    id: 'attachment',
    type: 'file',
    label: 'Proof of membership',
    required: true,
    acceptedTypes: ['application/pdf'],
    maxFileSizeMB: 1,
  },
];
beforeAll(async () => {
  replica = await MongoMemoryReplSet.create({
    binary: { version: '8.0.17' },
    replSet: { count: 1 },
  });
  await mongoose.connect(replica.getUri());
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
  const hash = await bcrypt.hash(password, 12);
  owner = await actor('owner', hash);
  moderator = await actor('moderator', hash);
  auditor = await actor('auditor', hash);
  org = await organization();
  foreign = await organization();
});
afterEach(() => vi.restoreAllMocks());
afterAll(async () => {
  await mongoose.disconnect();
  await replica?.stop();
  await rm(uploadDirectory, { recursive: true, force: true });
  await rm(mediaDirectory, { recursive: true, force: true });
});

describe('platform authentication and authorization', () => {
  it('separates admin and organization credentials, audiences and sessions', async () => {
    expect((await call(org, 'get', '/admin/overview')).status).toBe(401);
    expect((await call(owner, 'get', '/auth/me')).status).toBe(401);
    const login = await call(org, 'post', '/admin/auth/login', { email: org.email, password });
    expect(login.status).toBe(401);
    expect((await call(org, 'post', '/admin/auth/signup', {})).status).toBe(401);
    const hash = await AdminModel.findById(owner.model.id).select('+passwordHash');
    expect(hash.passwordHash).toMatch(/^\$2/);
    expect((await call(owner, 'get', '/admin/me')).body.data.passwordHash).toBeUndefined();
    expect((await call(org, 'get', '/auth/me')).body.data.role).toBeUndefined();
  });
  it('enforces least privilege and live role changes', async () => {
    const { e } = await event();
    for (const admin of [auditor, moderator])
      expect(
        (
          await call(admin, 'patch', `/admin/organizations/${org.id}/status`, {
            status: 'suspended',
            reason: 'Unauthorized role attempt',
          })
        ).status,
      ).toBe(403);
    expect(
      (
        await call(auditor, 'patch', `/admin/events/${e.id}/moderation`, {
          status: 'taken_down',
          reason: 'Unauthorized role attempt',
        })
      ).status,
    ).toBe(403);
    await AdminModel.updateOne({ _id: moderator.model.id }, { role: 'auditor' });
    expect(
      (
        await call(moderator, 'patch', `/admin/events/${e.id}/moderation`, {
          status: 'taken_down',
          reason: 'Role changed after login',
        })
      ).status,
    ).toBe(403);
    await AdminModel.updateOne({ _id: moderator.model.id }, { role: 'moderator', active: false });
    expect((await call(moderator, 'get', '/admin/overview')).status).toBe(401);
    await AdminModel.updateOne({ _id: moderator.model.id }, { active: true });
  });
  it('rotates admin refresh tokens, detects replay and revokes access on logout', async () => {
    const a = await actor('auditor', await bcrypt.hash(password, 12));
    const refreshed = await call(a, 'post', '/admin/auth/refresh');
    expect(refreshed.status).toBe(200);
    const replay = await request(app)
      .post('/api/v1/admin/auth/refresh')
      .set('Origin', origin)
      .set('Cookie', `${a.cookie.split(';')[0]}; eventora_csrf=${a.csrf}`)
      .set('x-csrf-token', a.csrf);
    expect(replay.status).toBe(401);
    a.token = refreshed.body.data.accessToken;
    expect((await call(a, 'get', '/admin/overview')).status).toBe(401);
    const b = await actor('auditor', await bcrypt.hash(password, 12));
    expect((await call(b, 'post', '/admin/auth/logout')).status).toBe(204);
    expect((await call(b, 'get', '/admin/overview')).status).toBe(401);
    expect((await AdminSessionModel.findOne({ adminId: b.model.id })).revokedAt).toBeTruthy();
  });
  it('paginates cross-platform collections, validates filters and omits credential data', async () => {
    await event();
    const organizations = await call(auditor, 'get', '/admin/organizations?pageSize=1');
    expect(organizations.body.data.items).toHaveLength(1);
    expect(organizations.body.data.pagination.hasNext).toBe(true);
    expect(JSON.stringify(organizations.body)).not.toMatch(/passwordHash|tokenHash/);
    const events = await call(auditor, 'get', '/admin/events?pageSize=1');
    expect(events.body.data.items[0].organizationId.name).toBe('Bonus test workspace');
    expect(events.body.data.items[0].form).toBeUndefined();
    expect((await call(owner, 'get', '/admin/organizations?pageSize=9999')).status).toBe(422);
    expect((await call(owner, 'get', '/admin/organizations?search[$ne]=x')).status).toBe(422);
    expect(
      (await call(owner, 'get', '/admin/overview')).body.data.organizations,
    ).toBeGreaterThanOrEqual(2);
  });
  it('requires reasons and atomically suspends access, public events and sessions', async () => {
    const { e, ticket } = await event();
    expect(
      (
        await call(owner, 'patch', `/admin/organizations/${org.id}/status`, {
          status: 'suspended',
          reason: 'bad',
        })
      ).status,
    ).toBe(422);
    expect(
      (
        await call(owner, 'patch', `/admin/organizations/${org.id}/status`, {
          status: 'suspended',
          reason: 'Verified policy violation',
        })
      ).status,
    ).toBe(200);
    expect((await call(org, 'get', '/dashboard')).status).toBe(401);
    expect((await request(app).get(`/api/v1/public/events/${e.slug}`)).status).toBe(404);
    expect((await publicPost(foreign, e, data(ticket))).status).toBe(404);
    expect((await call(org, 'post', '/auth/login', { email: org.email, password })).status).toBe(
      403,
    );
    expect((await call(org, 'post', '/auth/refresh')).status).toBe(401);
    expect(
      (
        await call(owner, 'patch', `/admin/organizations/${org.id}/status`, {
          status: 'active',
          reason: 'Verified appeal approved',
        })
      ).status,
    ).toBe(200);
    expect((await call(org, 'get', '/dashboard')).status).toBe(401);
    const login = await call(org, 'post', '/auth/login', { email: org.email, password });
    org.token = login.body.data.accessToken;
    expect((await call(org, 'get', '/dashboard')).status).toBe(200);
    expect(await AuditLogModel.countDocuments({ targetId: org.id })).toBe(2);
  });
  it('takes down events without losing registrations and blocks organizer republishing', async () => {
    const { e, ticket } = await event();
    const registration = await publicPost(org, e, data(ticket));
    expect(registration.status).toBe(201);
    expect(
      (
        await call(moderator, 'patch', `/admin/events/${e.id}/moderation`, {
          status: 'taken_down',
          reason: 'Reported content investigated',
        })
      ).status,
    ).toBe(200);
    expect((await request(app).get(`/api/v1/public/events/${e.slug}`)).status).toBe(404);
    expect((await publicPost(org, e, data(ticket))).status).toBe(404);
    expect(
      (await request(app).get(`/api/v1/public/tickets/${registration.body.data.qrToken}`)).body.data
        .status,
    ).toBe('unavailable');
    expect((await call(org, 'post', `/events/${e.id}/actions`, { action: 'publish' })).status).toBe(
      403,
    );
    expect(
      (await call(org, 'get', `/events/${e.id}/participants`)).body.data.pagination.total,
    ).toBe(1);
    expect(
      (
        await call(moderator, 'patch', `/admin/events/${e.id}/moderation`, {
          status: 'clear',
          reason: 'Content corrected and reviewed',
        })
      ).status,
    ).toBe(200);
    expect((await request(app).get(`/api/v1/public/events/${e.slug}`)).status).toBe(200);
    expect(
      (await call(owner, 'get', '/admin/audit?pageSize=1')).body.data.pagination.total,
    ).toBeGreaterThanOrEqual(4);
  });
});

describe('moderation transaction races', () => {
  it('serializes takedown with concurrent seat allocation', async () => {
    const { e, ticket } = await event();
    const results = await Promise.all([
      ...Array.from({ length: 6 }, () => publicPost(foreign, e, data(ticket))),
      call(owner, 'patch', `/admin/events/${e.id}/moderation`, {
        status: 'taken_down',
        reason: 'Concurrent moderation boundary check',
      }),
    ]);
    expect(results.at(-1).status).toBe(200);
    for (const response of results.slice(0, -1)) expect([201, 404]).toContain(response.status);
    const count = await RegistrationModel.countDocuments({ eventId: e.id });
    expect((await EventModel.findById(e.id)).registered).toBe(count);
    expect((await TicketModel.findById(ticket.id)).registered).toBe(count);
    expect((await publicPost(foreign, e, data(ticket))).status).toBe(404);
  });
  it('serializes organization suspension with registrations across events', async () => {
    const { e, ticket } = await event();
    const results = await Promise.all([
      ...Array.from({ length: 4 }, () => publicPost(foreign, e, data(ticket))),
      call(owner, 'patch', `/admin/organizations/${org.id}/status`, {
        status: 'suspended',
        reason: 'Concurrent suspension boundary check',
      }),
    ]);
    expect(results.at(-1).status).toBe(200);
    for (const response of results.slice(0, -1)) expect([201, 404]).toContain(response.status);
    expect((await EventModel.findById(e.id)).registered).toBe(
      await RegistrationModel.countDocuments({ eventId: e.id }),
    );
    expect((await publicPost(foreign, e, data(ticket))).status).toBe(404);
    await call(owner, 'patch', `/admin/organizations/${org.id}/status`, {
      status: 'active',
      reason: 'Restore race-test workspace access',
    });
    const login = await call(org, 'post', '/auth/login', { email: org.email, password });
    expect(login.status).toBe(200);
    org.token = login.body.data.accessToken;
  });
});

describe('private participant files', () => {
  it('claims an upload in the registration transaction, snapshots it, and protects downloads', async () => {
    const { e, ticket } = await event({ form: fileForm() });
    const uploaded = await upload(org, e);
    expect(uploaded.status).toBe(201);
    const input = data(ticket, { attachment: uploaded.body.data.token });
    expect((await publicPost(foreign, e, input)).status).toBe(422);
    const registered = await publicPost(org, e, input);
    expect(registered.status).toBe(201);
    expect((await publicPost(org, e, input)).status).toBe(200);
    const row = await RegistrationModel.findOne({
      registrationId: registered.body.data.registrationId,
    });
    const snapshot = row.answers.find((answer) => answer.id === 'attachment');
    expect(snapshot.value.name).toBe('proof.pdf');
    expect(JSON.stringify(row)).not.toContain(uploaded.body.data.token);
    const path = `/events/${e.id}/participants/${row.id}/files/${snapshot.value.fileId}`;
    expect((await request(app).get(`/api/v1${path}`)).status).toBe(401);
    expect((await call(foreign, 'get', path)).status).toBe(404);
    const download = await call(org, 'get', path);
    expect(download.status).toBe(200);
    expect(download.headers['content-type']).toContain('application/octet-stream');
    expect(download.headers['cache-control']).toBe('no-store');
    expect(Buffer.compare(download.body, pdf)).toBe(0);
    expect(
      (await publicPost(org, e, data(ticket, { attachment: uploaded.body.data.token }))).status,
    ).toBe(422);
    const file = await RegistrationFileModel.findById(snapshot.value.fileId).select('+storageKey');
    await cleanupExpiredFiles(new Date(Date.now() + 3 * 3600000));
    await expect(access(join(uploadDirectory, file.storageKey))).resolves.toBeUndefined();
    expect((await readFile(join(uploadDirectory, file.storageKey))).equals(pdf)).toBe(true);
  });
  it('rejects missing, fake, expired, foreign-event and wrong-field file references without claiming seats', async () => {
    const { e, ticket } = await event({ form: fileForm() }),
      other = await event({ form: fileForm() });
    const uploaded = await upload(org, e),
      token = uploaded.body.data.token;
    expect((await publicPost(org, e, data(ticket))).status).toBe(422);
    expect((await publicPost(org, e, data(ticket, { attachment: 'f'.repeat(64) }))).status).toBe(
      422,
    );
    expect((await publicPost(org, other.e, data(other.ticket, { attachment: token }))).status).toBe(
      422,
    );
    await RegistrationFileModel.updateMany(
      { eventId: e.id },
      { expiresAt: new Date(Date.now() - 1000) },
    );
    expect((await publicPost(org, e, data(ticket, { attachment: token }))).status).toBe(422);
    expect((await EventModel.findById(e.id)).registered).toBe(0);
    const file = await RegistrationFileModel.findOne({ eventId: e.id }).select('+storageKey');
    expect(await cleanupExpiredFiles()).toBeGreaterThanOrEqual(1);
    await expect(access(join(uploadDirectory, file.storageKey))).rejects.toMatchObject({
      code: 'ENOENT',
    });
  });
  it('enforces the workspace storage quota without leaving metadata or consuming a seat', async () => {
    const { e } = await event({ form: fileForm() });
    const previousQuota = env.UPLOAD_QUOTA_MB;
    const previousBytes =
      (await OrganizationModel.findById(org.id).select('+uploadBytes')).uploadBytes || 0;
    const count = await RegistrationFileModel.countDocuments({ organizationId: org.id });
    env.UPLOAD_QUOTA_MB = 1;
    await OrganizationModel.updateOne({ _id: org.id }, { uploadBytes: 1024 * 1024 });
    try {
      const response = await upload(org, e);
      expect(response.status).toBe(413);
      expect(response.body.error.code).toBe('WORKSPACE_STORAGE_LIMIT');
      expect(await RegistrationFileModel.countDocuments({ organizationId: org.id })).toBe(count);
      expect((await EventModel.findById(e.id)).registered).toBe(0);
    } finally {
      env.UPLOAD_QUOTA_MB = previousQuota;
      await OrganizationModel.updateOne({ _id: org.id }, { uploadBytes: previousBytes });
    }
  });

  it('rejects executable content, active PDFs, MIME spoofing, disallowed types and oversized files', async () => {
    const { e } = await event({ form: fileForm() });
    expect(
      (await upload(org, e, 'attachment', Buffer.from('<script>alert(1)</script>'))).status,
    ).toBe(422);
    expect(
      (await upload(org, e, 'attachment', Buffer.from('%PDF-1.7\n/JavaScript (evil)\n%%EOF')))
        .status,
    ).toBe(422);
    expect((await upload(org, e, 'attachment', png, 'picture.png', 'image/png')).status).toBe(422);
    expect((await upload(org, e, 'attachment', pdf, 'fake.png', 'image/png')).status).toBe(422);
    expect(
      (await upload(org, e, 'attachment', Buffer.alloc(6 * 1024 * 1024), 'large.pdf')).status,
    ).toBe(413);
    expect((await upload(org, e, 'unknown')).status).toBe(404);
    expect(
      (
        await org.agent
          .post(`/api/v1/public/events/${e.slug}/files/attachment`)
          .set('Origin', 'https://evil.example')
          .attach('file', pdf, 'proof.pdf')
      ).status,
    ).toBe(403);
  });
});

describe('media provider boundary and shared definitions', () => {
  it('uploads to local disk without credentials, persists artwork and serves exact public bytes across app instances', async () => {
    expect(env.MEDIA_PROVIDER).toBe('auto');
    expect(env.CLOUDINARY_CLOUD_NAME).toBe('');
    const post = () => call(org, 'post', '/media');
    const uploaded = await post().attach('file', png, {
      filename: '../../art.png',
      contentType: 'image/png',
    });
    expect(uploaded.status).toBe(201);
    const url = uploaded.body.data.url;
    expect(url).toMatch(/^\/api\/v1\/media\/assets\/[a-f0-9]{64}$/);
    const asset = await mongoose.models.MediaAsset.findOne({ organizationId: org.id, url }).lean();
    expect(asset).toMatchObject({ provider: 'local', mimeType: 'image/png', bytes: png.length });
    expect((await readFile(join(mediaDirectory, asset.publicId))).equals(png)).toBe(true);
    const artwork = await request(createApp()).get(url);
    expect(artwork.status).toBe(200);
    expect(artwork.headers['content-type']).toMatch(/^image\/png/);
    expect(artwork.headers['x-content-type-options']).toBe('nosniff');
    expect(artwork.body.equals(png)).toBe(true);
    const { e } = await event({ banner: url, gallery: [{ url, alt: 'Local artwork' }] });
    const publicEvent = await request(app).get(`/api/v1/public/events/${e.slug}`);
    expect(publicEvent.body.data.event.banner).toBe(url);
    expect(publicEvent.body.data.event.gallery[0].url).toBe(url);
    expect((await request(app).get(`/api/v1/media/assets/${'f'.repeat(64)}`)).status).toBe(404);
    expect((await request(app).get('/api/v1/media/assets/secret.env')).status).toBe(404);
    expect((await request(app).delete(url)).status).toBe(403);
    expect((await call(foreign, 'delete', `/media/assets/${asset.publicId}`)).status).toBe(404);
    expect((await request(app).post('/api/v1/media').attach('file', png, 'art.png')).status).toBe(
      403,
    );
    expect(
      (
        await post().attach('file', Buffer.from('<svg onload="alert(1)"/>'), {
          filename: 'art.png',
          contentType: 'image/png',
        })
      ).status,
    ).toBe(422);
    expect(
      (await post().attach('file', png, { filename: 'art.jpg', contentType: 'image/jpeg' })).status,
    ).toBe(422);
    expect((await post().attach('file', Buffer.alloc(6 * 1024 * 1024), 'large.png')).status).toBe(
      413,
    );
    await rm(join(mediaDirectory, asset.publicId));
    const missing = await request(app).get(url);
    expect(missing.status).toBe(404);
    expect(missing.headers['cache-control'] || '').not.toContain('immutable');
  });
  it('enforces the same phone validation at signup, profile, event create and event update', async () => {
    for (const phone of ['abcdefg', '-------', '123456', '+1234567890123456']) {
      const signup = await call(org, 'post', '/auth/signup', {
        name: 'Invalid studio',
        email: `${randomUUID()}@example.test`,
        password,
        phone,
      });
      expect(signup.status).toBe(422);
      expect(
        (await call(org, 'put', '/organizations/me', { name: 'Invalid studio', phone })).status,
      ).toBe(422);
      expect(
        (await call(org, 'post', '/events', { name: 'Invalid event', contactPhone: phone })).status,
      ).toBe(422);
    }
    const valid = { name: 'Validated studio', phone: '+1 (202) 555-0123' };
    expect((await call(org, 'put', '/organizations/me', valid)).body.data.phone).toBe(valid.phone);
    const created = await call(org, 'post', '/events', {
      name: 'Validated phone event',
      contactPhone: valid.phone,
    });
    expect(created.status).toBe(201);
    const current = created.body.data;
    const input = eventInputSchema.parse(current);
    expect(
      (
        await call(org, 'put', `/events/${current._id}`, {
          revision: current.revision,
          input: { ...input, contactPhone: 'letters' },
        })
      ).status,
    ).toBe(422);
    expect(
      (
        await call(org, 'put', `/events/${current._id}`, {
          revision: current.revision,
          input: { ...input, contactPhone: '' },
        })
      ).status,
    ).toBe(200);
  });
  it('registers with optional or removed names and keeps email delivery and historical snapshots intact', async () => {
    for (const form of [
      [{ ...defaultForm()[0], required: false, label: 'Preferred name' }, defaultForm()[1]],
      [defaultForm()[1]],
    ]) {
      const { e, ticket } = await event({ form });
      const input = {
        ticketId: String(ticket._id),
        idempotencyKey: randomUUID(),
        answers: { email: `${randomUUID()}@example.test` },
      };
      const response = await publicPost(org, e, input);
      expect(response.status).toBe(201);
      expect(response.body.data.name).toBe('Attendee');
      const stored = await RegistrationModel.findOne({ eventId: e.id });
      expect(stored.name).toBe('Attendee');
      expect(stored.answers.find((answer) => answer.id === 'email')).toMatchObject({
        label: 'Email address',
        type: 'email',
        value: input.answers.email,
      });
      expect(
        await mongoose.models.EmailDelivery.exists({ registrationId: stored._id }),
      ).toBeTruthy();
      const ticketView = await request(app).get(
        `/api/v1/public/tickets/${response.body.data.qrToken}`,
      );
      expect(ticketView.status).toBe(200);
      expect(JSON.stringify(ticketView.body)).not.toContain(input.answers.email);
    }
  });
  it('validates Cloudinary upload options and metadata, rejects MIME spoofing, and surfaces provider failure', async () => {
    const saved = {
      provider: env.MEDIA_PROVIDER,
      cloud: env.CLOUDINARY_CLOUD_NAME,
      key: env.CLOUDINARY_API_KEY,
      secret: env.CLOUDINARY_API_SECRET,
    };
    env.CLOUDINARY_CLOUD_NAME = 'contract-test';
    env.MEDIA_PROVIDER = 'cloudinary';
    env.CLOUDINARY_API_KEY = 'contract-test';
    env.CLOUDINARY_API_SECRET = 'contract-test';
    try {
      const spy = vi.spyOn(cloudinary.uploader, 'upload_stream').mockImplementation(
        (options, callback) =>
          new Writable({
            write(_chunk, _encoding, done) {
              done();
            },
            final(done) {
              callback(null, {
                public_id: 'test/asset',
                secure_url: 'https://res.cloudinary.com/test/image/upload/asset.png',
              });
              done();
            },
          }),
      );
      const media = () =>
        org.agent
          .post('/api/v1/media')
          .set('Origin', origin)
          .set('x-csrf-token', org.csrf)
          .set('Authorization', `Bearer ${org.token}`);
      expect(
        (await media().attach('file', png, { filename: 'image.png', contentType: 'image/png' }))
          .status,
      ).toBe(201);
      expect(spy.mock.calls[0][0]).toMatchObject({
        folder: `eventora/${org.id}`,
        resource_type: 'image',
        allowed_formats: ['jpg', 'png', 'webp'],
      });
      expect(
        await mongoose.models.MediaAsset.countDocuments({
          organizationId: org.id,
          provider: 'cloudinary',
        }),
      ).toBe(1);
      expect(
        (await media().attach('file', png, { filename: 'image.jpg', contentType: 'image/jpeg' }))
          .status,
      ).toBe(422);
      spy.mockImplementation(
        (_options, callback) =>
          new Writable({
            write(_c, _e, done) {
              done();
            },
            final(done) {
              callback(new Error('provider down'));
              done();
            },
          }),
      );
      expect(
        (await media().attach('file', png, { filename: 'image.png', contentType: 'image/png' }))
          .status,
      ).toBe(502);
      env.CLOUDINARY_CLOUD_NAME = '';
      expect(
        (await media().attach('file', png, { filename: 'image.png', contentType: 'image/png' }))
          .status,
      ).toBe(503);
    } finally {
      env.MEDIA_PROVIDER = saved.provider;
      env.CLOUDINARY_CLOUD_NAME = saved.cloud;
      env.CLOUDINARY_API_KEY = saved.key;
      env.CLOUDINARY_API_SECRET = saved.secret;
    }
  });
  it('validates file field settings, media links and bounded length rules', () => {
    expect(formSchema.safeParse(fileForm()).success).toBe(true);
    expect(
      answersSchema(fileForm()).safeParse({
        fullName: 'A',
        email: 'a@example.com',
        attachment: 'https://evil.example',
      }).success,
    ).toBe(false);
    expect(
      formSchema.safeParse([...defaultForm(), { ...fileForm()[2], acceptedTypes: ['text/html'] }])
        .success,
    ).toBe(false);
    expect(
      formSchema.safeParse([
        ...defaultForm(),
        { id: 'bio', type: 'text', label: 'Bio', required: true, min: -1 },
      ]).success,
    ).toBe(false);
    expect(
      eventInputSchema.safeParse({
        name: 'Gallery',
        gallery: [{ url: 'https://example.com/photo.png', alt: 'A workshop' }],
        videoUrl: 'https://www.youtube.com/watch?v=demo',
      }).success,
    ).toBe(true);
    expect(
      eventInputSchema.safeParse({ name: 'Gallery', videoUrl: 'javascript:alert(1)' }).success,
    ).toBe(false);
    expect(
      eventInputSchema.safeParse({
        name: 'Gallery',
        gallery: [{ url: 'https://example.com/photo.png', alt: '' }],
      }).success,
    ).toBe(false);
  });
  it('creates the uniqueness, tenant pagination and cleanup indexes used by the workflows', async () => {
    const indexes = await RegistrationModel.collection.indexes();
    expect(
      indexes.some((index) => index.unique && index.key.eventId === 1 && index.key.email === 1),
    ).toBe(true);
    expect(
      indexes.some(
        (index) =>
          index.key.organizationId === 1 && index.key.eventId === 1 && index.key.createdAt === -1,
      ),
    ).toBe(true);
    const uploadIndexes = await RegistrationFileModel.collection.indexes();
    expect(uploadIndexes.some((index) => index.unique && index.key.tokenHash === 1)).toBe(true);
  });
});
