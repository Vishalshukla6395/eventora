import mongoose from 'mongoose';
import { randomBytes } from 'node:crypto';
import { EventModel } from './event.model.js';
import { TicketModel } from '../tickets/ticket.model.js';
import { RegistrationModel } from '../registrations/registration.model.js';
import { AppError } from '../../errors/app-error.js';
export async function ownedEvent(organizationId, eventId) {
  const event = await EventModel.findOne({ _id: eventId, organizationId });
  if (!event) throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
  return event;
}
export async function createEvent(organizationId, input) {
  const root =
    input.name
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 70) || 'event';
  return EventModel.create({
    ...input,
    organizationId,
    slug: `${root}-${randomBytes(3).toString('hex')}`,
  });
}
export async function updateEvent(organizationId, eventId, revision, input) {
  const event = await ownedEvent(organizationId, eventId);
  if (input.capacity < event.registered)
    throw new AppError(
      409,
      'CAPACITY_TOO_LOW',
      'Capacity cannot be lower than existing registrations',
    );
  if (event.status === 'published') validatePublication(input);
  // Conditional comparison also serializes capacity edits with transactional registration updates.
  const updated = await EventModel.findOneAndUpdate(
    { _id: eventId, organizationId, revision, registered: { $lte: input.capacity } },
    { $set: input, $inc: { revision: 1 } },
    { returnDocument: 'after' },
  );
  if (!updated)
    throw new AppError(409, 'EDIT_CONFLICT', 'This event changed. Reload it before saving again.');
  return updated;
}
export function validatePublication(event) {
  const missing = [];
  if (!event.startsAt || !event.endsAt) missing.push('start and end dates');
  if (!event.venue) missing.push(event.mode === 'online' ? 'online meeting details' : 'venue');
  if (!event.contactEmail || !event.organizerName) missing.push('organizer and contact email');
  if (!event.landing.sections.some((s) => s.type === 'hero' && s.enabled))
    missing.push('hero section');
  if (!event.landing.sections.some((s) => s.type === 'registration' && s.enabled))
    missing.push('registration section');
  if (missing.length)
    throw new AppError(422, 'PUBLISH_INCOMPLETE', `Before publishing, add ${missing.join(', ')}.`);
}
export async function changeState(organizationId, eventId, action) {
  return mongoose.connection.transaction(async (session) => {
    const event = await EventModel.findOne({ _id: eventId, organizationId }).session(session);
    if (!event) throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
    if (event.status === 'cancelled')
      throw new AppError(409, 'EVENT_CANCELLED', 'Cancelled events cannot be reopened');
    if (action === 'publish') {
      if (event.moderationStatus === 'taken_down')
        throw new AppError(
          403,
          'EVENT_TAKEN_DOWN',
          'Platform moderation has taken down this event. Contact support.',
        );
      validatePublication(event);
      if (event.endsAt <= new Date().toISOString())
        throw new AppError(422, 'EVENT_ENDED', 'Set future event dates before publishing');
      const ticket = await TicketModel.exists({
        eventId,
        organizationId,
        capacity: { $gt: 0 },
      }).session(session);
      if (!ticket)
        throw new AppError(422, 'TICKETS_REQUIRED', 'Add a ticket category before publishing');
      event.status = 'published';
      event.publishedAt ||= new Date().toISOString();
    }
    if (action === 'unpublish') event.status = 'unpublished';
    if (action === 'cancel') {
      event.status = 'cancelled';
      event.registrationState = 'closed';
    }
    if (action === 'open') event.registrationState = 'open';
    if (action === 'close') event.registrationState = 'closed';
    event.revision += 1;
    await event.save({ session });
    return event;
  });
}
export async function deleteEvent(organizationId, eventId) {
  await mongoose.connection.transaction(async (session) => {
    const event = await EventModel.findOne({ _id: eventId, organizationId }).session(session);
    if (!event) throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
    if (
      event.registered ||
      (await RegistrationModel.exists({ eventId, organizationId }).session(session))
    )
      throw new AppError(
        409,
        'HAS_PARTICIPANTS',
        'Events with participants must be cancelled to preserve records',
      );
    await EventModel.deleteOne({ _id: eventId, organizationId }, { session });
    await TicketModel.deleteMany({ eventId, organizationId }, { session });
  });
}
