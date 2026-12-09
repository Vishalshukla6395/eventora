import { beforeAll, afterAll, describe, it, expect } from 'vitest';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { eventInputSchema, defaultForm, answersSchema } from '@eventora/shared';
import { createApp } from '../src/app.js';
import { EventModel } from '../src/modules/events/event.model.js';
import { TicketModel } from '../src/modules/tickets/ticket.model.js';
import { RegistrationModel } from '../src/modules/registrations/registration.model.js';
import { OrganizationModel } from '../src/modules/organizations/organization.model.js';
import { SessionModel } from '../src/modules/auth/session.model.js';
import { EmailDeliveryModel } from '../src/integrations/email.model.js';
import { csvCell } from '../src/modules/participants/participant.service.js';
import { SMTPServer } from 'smtp-server';
import { deliverConfirmation } from '../src/integrations/email.service.js';
import { env } from '../src/config/env.js';
const app = createApp(),
  origin = 'http://127.0.0.1:5173';
let replica;
let orgA, orgB;
let eventId, ticketId, slug;
const sample = () =>
  eventInputSchema.parse({
    name: 'Design Together 2027',
    startsAt: new Date(Date.now() + 5 * 86400000).toISOString(),
    endsAt: new Date(Date.now() + 6 * 86400000).toISOString(),
    venue: 'The Studio, Bengaluru',
    organizerName: 'Creative Collective',
    contactEmail: 'team@example.com',
    capacity: 5,
  });
async function organization(email) {
  const agent = request.agent(app);
  const csrf = (await agent.get('/api/v1/auth/csrf')).body.data.csrfToken;
  const r = await agent
    .post('/api/v1/auth/signup')
    .set('Origin', origin)
    .set('x-csrf-token', csrf)
    .send({
      name: 'Test Collective',
      email,
      phone: '+919999999999',
      password: 'A-long-test-password-99',
    });
  expect(r.status).toBe(201);
  return { agent, csrf, token: r.body.data.accessToken, id: r.body.data.organization._id };
}
function privateRequest(method, path, org = orgA) {
  return org.agent[method](`/api/v1${path}`)
    .set('Origin', origin)
    .set('x-csrf-token', org.csrf)
    .set('Authorization', `Bearer ${org.token}`);
}
function participant(email, ticket = ticketId, key = randomUUID()) {
  return { ticketId: ticket, idempotencyKey: key, answers: { fullName: 'Alex Rivera', email } };
}
function publicRegister(data) {
  return orgA.agent
    .post(`/api/v1/public/events/${slug}/registrations`)
    .set('Origin', origin)
    .set('x-csrf-token', orgA.csrf)
    .send(data);
}
beforeAll(async () => {
  replica = await MongoMemoryReplSet.create({
    binary: { version: '8.0.17' },
    replSet: { count: 1 },
  });
  await mongoose.connect(replica.getUri());
  await Promise.all([
    OrganizationModel.init(),
    SessionModel.init(),
    EventModel.init(),
    TicketModel.init(),
    RegistrationModel.init(),
    EmailDeliveryModel.init(),
  ]);
  orgA = await organization('a@example.com');
  orgB = await organization('b@example.com');
});
afterAll(async () => {
  await mongoose.disconnect();
  await replica?.stop();
});
describe('delivery outbox retry against a local SMTP sandbox', () => {
  it('sends exactly one retry after failure without changing the allocated seat', async () => {
    const messages = [];
    const smtp = new SMTPServer({
      authOptional: true,
      disabledCommands: ['STARTTLS'],
      onData(stream, _session, callback) {
        let text = '';
        stream.on('data', (chunk) => {
          text += chunk.toString();
        });
        stream.on('end', () => {
          messages.push(text);
          callback();
        });
      },
    });
    await new Promise((resolve) => smtp.listen(0, '127.0.0.1', resolve));
    const previous = { host: env.SMTP_HOST, port: env.SMTP_PORT, user: env.SMTP_USER };
    env.SMTP_HOST = '127.0.0.1';
    env.SMTP_PORT = smtp.server.address().port;
    env.SMTP_USER = '';
    try {
      const event = await EventModel.create({
        ...sample(),
        organizationId: orgA.id,
        slug: `smtp-${randomUUID()}`,
        status: 'published',
      });
      const ticket = await TicketModel.create({
        organizationId: orgA.id,
        eventId: event._id,
        name: 'Sandbox',
        capacity: 1,
      });
      // Simulate the initial unavailable SMTP path, then retry through the actual transport.
      env.SMTP_HOST = '';
      const response = await orgA.agent
        .post(`/api/v1/public/events/${event.slug}/registrations`)
        .set('Origin', origin)
        .set('x-csrf-token', orgA.csrf)
        .send(participant('sandbox@example.com', String(ticket._id)));
      expect(response.status).toBe(201);
      expect(response.body.data.emailStatus).toBe('failed');
      const registration = await RegistrationModel.findOne({
        registrationId: response.body.data.registrationId,
      });
      env.SMTP_HOST = '127.0.0.1';
      await deliverConfirmation(registration.id);
      await deliverConfirmation(registration.id);
      expect(messages).toHaveLength(1);
      expect(messages[0]).toContain('sandbox@example.com');
      expect((await EmailDeliveryModel.findOne({ registrationId: registration._id })).status).toBe(
        'sent',
      );
      expect((await EventModel.findById(event._id)).registered).toBe(1);
      expect(await RegistrationModel.countDocuments({ eventId: event._id })).toBe(1);
    } finally {
      env.SMTP_HOST = previous.host;
      env.SMTP_PORT = previous.port;
      env.SMTP_USER = previous.user;
      await new Promise((resolve) => smtp.close(resolve));
    }
  });
});
describe('organization security', () => {
  it('keeps CSRF stable across tabs and rejects malformed values without server errors', async () => {
    expect((await orgA.agent.get('/api/v1/auth/csrf')).body.data.csrfToken).toBe(orgA.csrf);
    const invalid = await request(app)
      .post('/api/v1/auth/logout')
      .set('Origin', origin)
      .set('Cookie', 'eventora_csrf=bad')
      .set('x-csrf-token', 'bad');
    expect(invalid.status).toBe(403);
    expect((await orgA.agent.get('/api/v1/auth/session')).body.data.authenticated).toBe(true);
    expect((await request(app).get('/api/v1/auth/session')).body.data.authenticated).toBe(false);
  });
  it('hashes passwords and excludes sensitive fields', async () => {
    const org = await OrganizationModel.findById(orgA.id).select('+passwordHash');
    expect(org.passwordHash).toMatch(/^\$2/);
    const me = await privateRequest('get', '/auth/me');
    expect(me.body.data.passwordHash).toBeUndefined();
  });
  it('rejects invalid login and missing CSRF', async () => {
    expect(
      (
        await orgA.agent
          .post('/api/v1/auth/login')
          .set('Origin', origin)
          .send({ email: 'a@example.com', password: 'bad' })
      ).status,
    ).toBe(403);
    const r = await orgA.agent
      .post('/api/v1/auth/login')
      .set('Origin', origin)
      .set('x-csrf-token', orgA.csrf)
      .send({ email: 'a@example.com', password: 'bad' });
    expect(r.status).toBe(401);
  });
  it('rejects hostile origins and NoSQL-shaped input', async () => {
    const r = await orgA.agent
      .post('/api/v1/auth/login')
      .set('Origin', 'https://evil.example')
      .set('x-csrf-token', orgA.csrf)
      .send({ email: 'a@example.com', password: 'bad' });
    expect(r.status).toBe(403);
    const r2 = await orgA.agent
      .post('/api/v1/auth/login')
      .set('Origin', origin)
      .set('x-csrf-token', orgA.csrf)
      .send({ email: { $ne: null }, password: 'bad' });
    expect(r2.status).toBe(422);
  });
  it('refreshes an expired access token and revokes logout sessions', async () => {
    const org = await organization('refresh@example.com');
    const decoded = jwt.decode(org.token);
    const expired = jwt.sign(
      { sid: decoded.sid, exp: Math.floor(Date.now() / 1000) - 1 },
      process.env.JWT_SECRET,
      { subject: decoded.sub, audience: 'eventora-api', issuer: 'eventora' },
    );
    expect(
      (await org.agent.get('/api/v1/auth/me').set('Authorization', `Bearer ${expired}`)).status,
    ).toBe(401);
    const r = await org.agent
      .post('/api/v1/auth/refresh')
      .set('Origin', origin)
      .set('x-csrf-token', org.csrf);
    expect(r.status).toBe(200);
    expect(
      (
        await org.agent
          .get('/api/v1/auth/me')
          .set('Authorization', `Bearer ${r.body.data.accessToken}`)
      ).status,
    ).toBe(200);
    await org.agent.post('/api/v1/auth/logout').set('Origin', origin).set('x-csrf-token', org.csrf);
    expect(
      (
        await org.agent
          .get('/api/v1/auth/me')
          .set('Authorization', `Bearer ${r.body.data.accessToken}`)
      ).status,
    ).toBe(401);
  });
  it('detects reuse of a rotated refresh cookie', async () => {
    const org = await organization('reuse@example.com');
    const login = await org.agent
      .post('/api/v1/auth/login')
      .set('Origin', origin)
      .set('x-csrf-token', org.csrf)
      .send({ email: 'reuse@example.com', password: 'A-long-test-password-99' });
    const oldCookie = login.headers['set-cookie']
      .find((s) => s.startsWith('eventora_refresh='))
      .split(';')[0];
    const next = await org.agent
      .post('/api/v1/auth/refresh')
      .set('Origin', origin)
      .set('x-csrf-token', org.csrf);
    expect(next.status).toBe(200);
    const replay = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Origin', origin)
      .set('Cookie', [oldCookie, `eventora_csrf=${org.csrf}`])
      .set('x-csrf-token', org.csrf);
    expect(replay.status).toBe(401);
    expect(
      (
        await org.agent
          .get('/api/v1/auth/me')
          .set('Authorization', `Bearer ${next.body.data.accessToken}`)
      ).status,
    ).toBe(401);
  });
});
describe('event configuration, isolation and publication', () => {
  it('creates a private draft and persists builder configuration', async () => {
    const r = await privateRequest('post', '/events').send(sample());
    expect(r.status).toBe(201);
    eventId = r.body.data._id;
    slug = r.body.data.slug;
    expect((await request(app).get(`/api/v1/public/events/${slug}`)).status).toBe(404);
    const configured = sample();
    configured.landing.template = 'gathering';
    configured.landing.sections.reverse();
    const update = await privateRequest('put', `/events/${eventId}`).send({
      revision: 0,
      input: configured,
    });
    expect(update.status).toBe(200);
    expect(update.body.data.landing.sections[0].type).toBe('registration');
    expect(update.body.data.landing.template).toBe('gathering');
  });
  it('rejects cross-organization reads, writes, tickets, analytics, participants, exports and deletion', async () => {
    for (const path of [
      `/events/${eventId}`,
      `/events/${eventId}/participants`,
      `/events/${eventId}/participants/export`,
      `/events/${eventId}/analytics`,
    ])
      expect((await privateRequest('get', path, orgB)).status).toBe(404);
    expect(
      (
        await privateRequest('put', `/events/${eventId}`, orgB).send({
          revision: 1,
          input: sample(),
        })
      ).status,
    ).toBe(404);
    expect(
      (
        await privateRequest('post', `/events/${eventId}/tickets`, orgB).send({
          name: 'Intruder',
          capacity: 3,
        })
      ).status,
    ).toBe(404);
    expect((await privateRequest('delete', `/events/${eventId}`, orgB)).status).toBe(404);
  });
  it('prevents edit conflicts, creates tickets and publishes', async () => {
    expect(
      (await privateRequest('put', `/events/${eventId}`).send({ revision: 0, input: sample() }))
        .status,
    ).toBe(409);
    expect(
      (await privateRequest('post', `/events/${eventId}/actions`).send({ action: 'publish' }))
        .status,
    ).toBe(422);
    const t = await privateRequest('post', `/events/${eventId}/tickets`).send({
      name: 'General',
      capacity: 3,
    });
    expect(t.status).toBe(201);
    ticketId = t.body.data._id;
    expect(
      (await privateRequest('post', `/events/${eventId}/actions`).send({ action: 'publish' }))
        .status,
    ).toBe(200);
    const page = await request(app).get(`/api/v1/public/events/${slug}`);
    expect(page.status).toBe(200);
    expect(page.body.data.event.organizationId).toBeUndefined();
    expect(page.body.data.event.landing.template).toBe('gathering');
  });
});
describe('registration correctness', () => {
  it('allows exactly one simultaneous claimant of the final overall seat', async () => {
    const response = await privateRequest('post', '/events').send({ ...sample(), capacity: 1 });
    const id = response.body.data._id;
    const category = await privateRequest('post', `/events/${id}/tickets`).send({
      name: 'Last seat',
      capacity: 10,
    });
    await privateRequest('post', `/events/${id}/actions`).send({ action: 'publish' });
    const results = await Promise.all(
      Array.from({ length: 6 }, (_, i) =>
        orgA.agent
          .post(`/api/v1/public/events/${response.body.data.slug}/registrations`)
          .set('Origin', origin)
          .set('x-csrf-token', orgA.csrf)
          .send(participant(`final-seat-${i}@example.com`, category.body.data._id)),
      ),
    );
    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    expect(results.filter((r) => r.status === 409)).toHaveLength(5);
    expect((await EventModel.findById(id)).registered).toBe(1);
    expect((await TicketModel.findById(category.body.data._id)).registered).toBe(1);
    expect(await RegistrationModel.countDocuments({ eventId: id })).toBe(1);
  });
  it('keeps never-published cancelled drafts private', async () => {
    const r = await privateRequest('post', '/events').send(sample());
    await privateRequest('post', `/events/${r.body.data._id}/actions`).send({ action: 'cancel' });
    expect((await request(app).get(`/api/v1/public/events/${r.body.data.slug}`)).status).toBe(404);
  });
  it('validates the configured schema and rejects unknown answers', async () => {
    const data = participant('invalid');
    expect((await publicRegister(data)).status).toBe(422);
    expect(
      (
        await publicRegister({
          ...participant('unknown@example.com'),
          answers: { fullName: 'Alex', email: 'unknown@example.com', admin: 'true' },
        })
      ).status,
    ).toBe(422);
    expect(answersSchema(defaultForm()).safeParse({ fullName: '', email: 'bad' }).success).toBe(
      false,
    );
  });
  it('commits registrations despite email failure and makes retries idempotent', async () => {
    const data = participant('alex@example.com');
    const r = await publicRegister(data);
    expect(r.status).toBe(201);
    expect(r.body.data.emailStatus).toBe('failed');
    expect(r.body.data.qrToken).toHaveLength(64);
    const again = await publicRegister(data);
    expect(again.status).toBe(200);
    expect(again.body.data.registrationId).toBe(r.body.data.registrationId);
    expect(
      (await publicRegister({ ...data, answers: { ...data.answers, fullName: 'Other' } })).status,
    ).toBe(409);
    expect(await RegistrationModel.countDocuments({ eventId })).toBe(1);
    expect((await EventModel.findById(eventId)).registered).toBe(1);
    const download = await request(app).get(
      `/api/v1/public/tickets/${r.body.data.qrToken}/download`,
    );
    expect(download.status).toBe(200);
    expect(download.headers['content-type']).toContain('image/svg+xml');
  });
  it('rejects duplicate email, normalized case and foreign ticket selection', async () => {
    expect((await publicRegister(participant('ALEX@example.com'))).status).toBe(409);
    expect(
      (
        await publicRegister(
          participant('other@example.com', new mongoose.Types.ObjectId().toString()),
        )
      ).status,
    ).toBe(409);
    expect((await EventModel.findById(eventId)).registered).toBe(1);
  });
  it('serializes concurrent claims and never exceeds category capacity', async () => {
    const results = await Promise.all(
      Array.from({ length: 10 }, (_, i) => publicRegister(participant(`race${i}@example.com`))),
    );
    expect(results.filter((r) => r.status === 201)).toHaveLength(2);
    expect(results.every((r) => [201, 409].includes(r.status))).toBe(true);
    expect((await TicketModel.findById(ticketId)).registered).toBe(3);
    expect((await EventModel.findById(eventId)).registered).toBe(3);
  });
  it('enforces overall capacity across categories under concurrent requests', async () => {
    const t = await privateRequest('post', `/events/${eventId}/tickets`).send({
      name: 'Student',
      capacity: 20,
    });
    const results = await Promise.all(
      Array.from({ length: 8 }, (_, i) =>
        publicRegister(participant(`overall${i}@example.com`, t.body.data._id)),
      ),
    );
    expect(results.filter((r) => r.status === 201)).toHaveLength(2);
    expect((await EventModel.findById(eventId)).registered).toBe(5);
    expect(await RegistrationModel.countDocuments({ eventId })).toBe(5);
  });
  it('preserves historical answers after the form changes', async () => {
    const existing = await RegistrationModel.findOne({ eventId, email: 'alex@example.com' });
    const event = await EventModel.findById(eventId);
    const input = eventInputSchema.parse(event.toObject());
    input.form[0].label = 'Your preferred name';
    const r = await privateRequest('put', `/events/${eventId}`).send({
      revision: event.revision,
      input,
    });
    expect(r.status).toBe(200);
    const again = await RegistrationModel.findById(existing._id);
    expect(again.answers[0].label).toBe('Full name');
  });
  it('protects allocated capacity, participant history and scoped export', async () => {
    expect(
      (
        await privateRequest('put', `/events/${eventId}/tickets/${ticketId}`).send({
          name: 'General',
          capacity: 1,
        })
      ).status,
    ).toBe(409);
    expect((await privateRequest('delete', `/events/${eventId}`)).status).toBe(409);
    const p = await privateRequest(
      'get',
      `/events/${eventId}/participants?pageSize=2&search=alex%40example.com&sort=oldest`,
    );
    expect(p.body.data.pagination.total).toBe(1);
    expect(p.body.data.items[0].qrToken).toBeUndefined();
    const csv = await privateRequest(
      'get',
      `/events/${eventId}/participants/export?search=alex%40example.com`,
    );
    expect(csv.status).toBe(200);
    expect(csv.text).toContain('alex@example.com');
    expect(csv.text).not.toContain('race');
    expect(csvCell('=HYPERLINK("evil")')).toMatch(/^"'/);
    expect(csvCell('\t+123')).toMatch(/^"'/);
  });
  it('enforces time windows, manual closure, unpublished privacy and cancellation', async () => {
    const r = await privateRequest('post', '/events').send(sample());
    const id = r.body.data._id;
    const t = await privateRequest('post', `/events/${id}/tickets`).send({
      name: 'Free',
      capacity: 5,
    });
    await privateRequest('post', `/events/${id}/actions`).send({ action: 'publish' });
    const register = () =>
      orgA.agent
        .post(`/api/v1/public/events/${r.body.data.slug}/registrations`)
        .set('Origin', origin)
        .set('x-csrf-token', orgA.csrf)
        .send(participant('window@example.com', t.body.data._id));
    await EventModel.updateOne(
      { _id: id },
      { registrationOpensAt: new Date(Date.now() + 100000).toISOString() },
    );
    expect((await register()).status).toBe(409);
    await EventModel.updateOne(
      { _id: id },
      { registrationOpensAt: '', registrationClosesAt: new Date(Date.now() - 1000).toISOString() },
    );
    expect((await register()).status).toBe(409);
    await EventModel.updateOne({ _id: id }, { registrationClosesAt: '' });
    await privateRequest('post', `/events/${id}/actions`).send({ action: 'close' });
    expect((await register()).status).toBe(409);
    await privateRequest('post', `/events/${id}/actions`).send({ action: 'unpublish' });
    expect((await request(app).get(`/api/v1/public/events/${r.body.data.slug}`)).status).toBe(404);
    await privateRequest('post', `/events/${id}/actions`).send({ action: 'cancel' });
    expect((await register()).status).toBe(409);
  });
  it('applies category/date filters, bounded pagination, literal search and stable sorting', async () => {
    const historical = await RegistrationModel.findOne({ eventId, email: 'alex@example.com' });
    await RegistrationModel.collection.updateOne(
      { _id: historical._id },
      { $set: { createdAt: new Date('2000-01-01T12:00:00Z'), phone: '+919111111111' } },
    );
    const [category, date, phone, first, second, literal, oversized] = await Promise.all([
      privateRequest('get', `/events/${eventId}/participants?ticketId=${ticketId}`),
      privateRequest(
        'get',
        `/events/${eventId}/participants?from=2000-01-01&to=2000-01-01&sort=oldest`,
      ),
      privateRequest('get', `/events/${eventId}/participants?search=9111111111`),
      privateRequest('get', `/events/${eventId}/participants?page=1&pageSize=2&sort=oldest`),
      privateRequest('get', `/events/${eventId}/participants?page=2&pageSize=2&sort=oldest`),
      privateRequest('get', `/events/${eventId}/participants?search=.%2A`),
      privateRequest('get', `/events/${eventId}/participants?pageSize=101`),
    ]);
    expect(category.body.data.pagination.total).toBe(3);
    expect(date.body.data.pagination.total).toBe(1);
    expect(phone.body.data.pagination.total).toBe(1);
    expect(first.body.data.pagination.total).toBe(5);
    expect(first.body.data.items[0].email).toBe('alex@example.com');
    expect(
      new Set([...first.body.data.items, ...second.body.data.items].map((r) => r._id)).size,
    ).toBe(4);
    expect(literal.body.data.pagination.total).toBe(0);
    expect(oversized.status).toBe(422);
  });
});
