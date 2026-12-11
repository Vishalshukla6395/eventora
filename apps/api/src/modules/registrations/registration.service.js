import mongoose from 'mongoose';
import { randomBytes, createHash } from 'node:crypto';
import { z } from 'zod';
import { answersSchema, availability } from '@eventora/shared';
import { EventModel } from '../events/event.model.js';
import { TicketModel } from '../tickets/ticket.model.js';
import { RegistrationModel } from './registration.model.js';
import { EmailDeliveryModel } from '../../integrations/email.model.js';
import { deliverConfirmation } from '../../integrations/email.service.js';
import { AppError } from '../../errors/app-error.js';
import { logger } from '../../utils/logger.js';
import { objectId } from '../../middleware/http.js';
import { OrganizationModel } from '../organizations/organization.model.js';
import { resolveFiles, fileSnapshot } from '../uploads/upload.service.js';
export const registrationInput = z
  .object({
    ticketId: objectId,
    answers: z.record(
      z.string(),
      z.union([
        z.string().max(8000),
        z.number(),
        z.boolean(),
        z.array(z.string().max(2000)).max(40),
      ]),
    ),
    idempotencyKey: z.uuid(),
  })
  .strict();
function digest(input) {
  const ordered = Object.fromEntries(
    Object.entries(input.answers).sort(([a], [b]) => a.localeCompare(b)),
  );
  return createHash('sha256')
    .update(JSON.stringify({ ticketId: input.ticketId, answers: ordered }))
    .digest('hex');
}
export async function registerParticipant(slug, input, uploadSessionSecret) {
  const payloadHash = digest(input);
  let replay = false;
  let registeredId = '';
  const commit = async () =>
    mongoose.connection.transaction(async (session) => {
      const event = await EventModel.findOne({ slug }).session(session);
      if (!event || !['published', 'cancelled'].includes(event.status))
        throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
      if (event.moderationStatus === 'taken_down')
        throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
      // A write fence serializes suspension with registrations, including transaction retries.
      const organization = await OrganizationModel.updateOne(
        { _id: event.organizationId, status: { $ne: 'suspended' } },
        { $inc: { registrationFence: 1 } },
        { session },
      );
      if (!organization.matchedCount) throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
      const existing = await RegistrationModel.findOne({
        eventId: event._id,
        idempotencyKey: input.idempotencyKey,
      })
        .select('+payloadHash +qrToken')
        .session(session);
      if (existing) {
        if (existing.payloadHash !== payloadHash)
          throw new AppError(
            409,
            'IDEMPOTENCY_CONFLICT',
            'This request key was already used with different details',
          );
        replay = true;
        registeredId = existing.id;
        return existing;
      }
      const closed = availability(event);
      if (closed) throw new AppError(409, 'REGISTRATION_UNAVAILABLE', closed);
      const answers = answersSchema(event.form).parse(input.answers);
      const files = await resolveFiles(event, answers, uploadSessionSecret, session);
      const email = String(answers.email);
      if (await RegistrationModel.exists({ eventId: event._id, email }).session(session))
        throw new AppError(
          409,
          'ALREADY_REGISTERED',
          'This email is already registered for this event',
        );
      const eventClaim = await EventModel.updateOne(
        {
          _id: event._id,
          status: 'published',
          registrationState: 'open',
          registered: { $lt: event.capacity },
          revision: event.revision,
        },
        { $inc: { registered: 1 } },
        { session },
      );
      if (!eventClaim.modifiedCount)
        throw new AppError(409, 'SOLD_OUT', 'This event is no longer available');
      const ticket = await TicketModel.findOneAndUpdate(
        {
          _id: input.ticketId,
          eventId: event._id,
          organizationId: event.organizationId,
          $expr: { $lt: ['$registered', '$capacity'] },
        },
        { $inc: { registered: 1 } },
        { returnDocument: 'after', session },
      );
      if (!ticket)
        throw new AppError(
          409,
          'TICKET_SOLD_OUT',
          'This ticket category is unavailable or sold out',
        );
      const [registration] = await RegistrationModel.create(
        [
          {
            organizationId: event.organizationId,
            eventId: event._id,
            ticketId: ticket._id,
            registrationId: `EV-${randomBytes(6).toString('hex').toUpperCase()}`,
            idempotencyKey: input.idempotencyKey,
            payloadHash,
            qrToken: randomBytes(32).toString('hex'),
            name: answers.fullName ? String(answers.fullName) : 'Attendee',
            email,
            phone: String(answers.phone || ''),
            eventName: event.name,
            ticketName: ticket.name,
            eventStartsAt: event.startsAt,
            eventTimezone: event.timezone,
            eventVenue: event.venue,
            answers: event.form
              .filter((f) => answers[f.id] !== undefined)
              .map((f) => ({
                id: f.id,
                label: f.label,
                type: f.type,
                value: files.has(f.id) ? fileSnapshot(files.get(f.id)) : answers[f.id],
              })),
          },
        ],
        { session },
      );
      for (const file of files.values()) {
        file.registrationId = registration._id;
        await file.save({ session });
      }
      await EmailDeliveryModel.create(
        [{ organizationId: event.organizationId, registrationId: registration._id }],
        { session },
      );
      registeredId = registration.id;
      return registration;
    });
  let registration;
  try {
    registration = await commit();
  } catch (error) {
    // Concurrent requests with the same key may meet the unique index after retry.
    if (error instanceof mongoose.mongo.MongoServerError && error.code === 11000) {
      const event = await EventModel.findOne({ slug }).select('_id');
      const old = event
        ? await RegistrationModel.findOne({
            eventId: event._id,
            idempotencyKey: input.idempotencyKey,
          }).select('+payloadHash +qrToken')
        : null;
      if (!old || old.payloadHash !== payloadHash)
        throw new AppError(
          409,
          'ALREADY_REGISTERED',
          'This email or request has already been registered',
        );
      registration = old;
      registeredId = old.id;
      replay = true;
    } else throw error;
  }
  if (!replay) {
    try {
      await deliverConfirmation(registeredId);
    } catch {
      logger.warn(
        { registrationId: registeredId },
        'Delivery could not be processed after registration commit',
      );
    }
  }
  const delivery = await EmailDeliveryModel.findOne({ registrationId: registeredId })
    .select('status')
    .catch(() => null);
  return {
    registrationId: registration.registrationId,
    name: registration.name,
    eventName: registration.eventName,
    ticketName: registration.ticketName,
    qrToken: registration.qrToken,
    emailStatus: delivery?.status || 'pending',
    replay,
  };
}
