import mongoose from 'mongoose';
import { writeFileSync } from 'node:fs';
import { connectDatabase } from '../apps/api/src/database/connect.js';
import { EventModel } from '../apps/api/src/modules/events/event.model.js';
import { TicketModel } from '../apps/api/src/modules/tickets/ticket.model.js';
import { RegistrationModel } from '../apps/api/src/modules/registrations/registration.model.js';
import { OrganizationModel } from '../apps/api/src/modules/organizations/organization.model.js';
import { RegistrationFileModel } from '../apps/api/src/modules/uploads/upload.model.js';
import { AdminSessionModel } from '../apps/api/src/modules/admin/admin.model.js';
import { SessionModel } from '../apps/api/src/modules/auth/session.model.js';

// Read-only operational audit. It reports counts and plans, never participant records.
await connectDatabase();
try {
  let state;
  await mongoose.connection.transaction(async (session) => {
    const events = await EventModel.find()
      .select('organizationId registered capacity')
      .session(session)
      .lean();
    const tickets = await TicketModel.find()
      .select('organizationId eventId registered capacity')
      .session(session)
      .lean();
    const counts = await RegistrationModel.aggregate([
      {
        $group: {
          _id: { organizationId: '$organizationId', eventId: '$eventId', ticketId: '$ticketId' },
          count: { $sum: 1 },
        },
      },
    ]).session(session);
    const organizations = await OrganizationModel.find().select('_id').session(session).lean();
    state = { events, tickets, counts, organizations };
  });
  const organizations = new Set(state.organizations.map((row) => String(row._id)));
  const events = new Map(state.events.map((row) => [String(row._id), row]));
  const tickets = new Map(state.tickets.map((row) => [String(row._id), row]));
  const eventCounts = new Map(),
    ticketCounts = new Map();
  let tenantReferenceErrors = 0,
    orphanReferences = 0;
  for (const row of state.counts) {
    const event = events.get(String(row._id.eventId)),
      ticket = tickets.get(String(row._id.ticketId));
    if (!event || !ticket || !organizations.has(String(row._id.organizationId)))
      orphanReferences += row.count;
    else if (
      String(event.organizationId) !== String(row._id.organizationId) ||
      String(ticket.organizationId) !== String(row._id.organizationId) ||
      String(ticket.eventId) !== String(event._id)
    )
      tenantReferenceErrors += row.count;
    eventCounts.set(
      String(row._id.eventId),
      (eventCounts.get(String(row._id.eventId)) || 0) + row.count,
    );
    ticketCounts.set(
      String(row._id.ticketId),
      (ticketCounts.get(String(row._id.ticketId)) || 0) + row.count,
    );
  }
  const eventCounterErrors = state.events.filter(
    (row) =>
      row.registered !== (eventCounts.get(String(row._id)) || 0) || row.registered > row.capacity,
  ).length;
  const ticketCounterErrors = state.tickets.filter(
    (row) =>
      row.registered !== (ticketCounts.get(String(row._id)) || 0) || row.registered > row.capacity,
  ).length;
  const indexEvidence = {};
  for (const [name, model] of Object.entries({
    Event: EventModel,
    Ticket: TicketModel,
    Registration: RegistrationModel,
    RegistrationFile: RegistrationFileModel,
    Session: SessionModel,
    AdminSession: AdminSessionModel,
  })) {
    const exists = await mongoose.connection.db
      .listCollections({ name: model.collection.name })
      .hasNext();
    indexEvidence[name] = exists
      ? (await model.collection.indexes()).map((index) => ({
          key: index.key,
          unique: !!index.unique,
          ...(index.expireAfterSeconds !== undefined
            ? { expireAfterSeconds: index.expireAfterSeconds }
            : {}),
        }))
      : [];
  }
  const sample = state.events[0];
  let participantPlan = null;
  if (sample) {
    const result = await RegistrationModel.find({
      organizationId: sample.organizationId,
      eventId: sample._id,
    })
      .sort({ createdAt: -1, _id: 1 })
      .limit(12)
      .explain('queryPlanner');
    participantPlan = result.queryPlanner.winningPlan;
  }
  const report = {
    checkedAt: new Date().toISOString(),
    scope:
      'Read-only snapshot of the configured database; counts and index/plan evidence only. No production load claim.',
    organizations: state.organizations.length,
    events: state.events.length,
    tickets: state.tickets.length,
    registrations: state.counts.reduce((sum, row) => sum + row.count, 0),
    tenantReferenceErrors,
    orphanReferences,
    eventCounterErrors,
    ticketCounterErrors,
    indexEvidence,
    participantPlan,
  };
  // Query plans can contain IDs. Keep the full plan local; publish only stage/index names.
  function stages(value) {
    if (!value || typeof value !== 'object') return [];
    return [
      ...(value.stage
        ? [{ stage: value.stage, ...(value.indexName ? { indexName: value.indexName } : {}) }]
        : []),
      ...Object.values(value).flatMap((item) =>
        Array.isArray(item) ? item.flatMap(stages) : stages(item),
      ),
    ];
  }
  report.participantPlan = stages(participantPlan);
  writeFileSync('docs/database-audit.json', JSON.stringify(report, null, 2) + '\n');
  console.info(
    JSON.stringify({ ...report, indexEvidence: 'See docs/database-audit.json' }, null, 2),
  );
  if (tenantReferenceErrors || orphanReferences || eventCounterErrors || ticketCounterErrors)
    process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
