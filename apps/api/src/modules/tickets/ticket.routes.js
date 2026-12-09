import { Router } from 'express';
import mongoose from 'mongoose';
import { ticketInputSchema } from '@eventora/shared';
import { tenant } from '../../middleware/auth.js';
import { param } from '../../middleware/http.js';
import { ownedEvent } from '../events/event.service.js';
import { EventModel } from '../events/event.model.js';
import { TicketModel } from './ticket.model.js';
import { AppError } from '../../errors/app-error.js';
export const ticketRoutes = Router({ mergeParams: true });
ticketRoutes.post('/', async (req, res) => {
  const organizationId = tenant(req),
    eventId = param(req, 'eventId');
  const input = ticketInputSchema.parse(req.body);
  const ticket = await mongoose.connection.transaction(async (session) => {
    const event = await EventModel.findOneAndUpdate(
      { _id: eventId, organizationId },
      { $inc: { revision: 1 } },
      { session },
    );
    if (!event) throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
    const count = await TicketModel.countDocuments({ eventId, organizationId }).session(session);
    if (count >= 30) throw new AppError(422, 'TICKET_LIMIT', 'Use at most 30 ticket categories');
    const [created] = await TicketModel.create([{ ...input, organizationId, eventId }], {
      session,
    });
    return created;
  });
  res.status(201).json({ data: ticket });
});
ticketRoutes.put('/:ticketId', async (req, res) => {
  const organizationId = tenant(req),
    eventId = param(req, 'eventId'),
    ticketId = param(req, 'ticketId');
  const input = ticketInputSchema.parse(req.body);
  await ownedEvent(organizationId, eventId);
  const ticket = await TicketModel.findOneAndUpdate(
    { _id: ticketId, eventId, organizationId, registered: { $lte: input.capacity } },
    { $set: input },
    { returnDocument: 'after' },
  );
  if (!ticket)
    throw new AppError(
      409,
      'TICKET_CONFLICT',
      'Ticket not found or capacity is below existing registrations',
    );
  res.json({ data: ticket });
});
ticketRoutes.delete('/:ticketId', async (req, res) => {
  const organizationId = tenant(req),
    eventId = param(req, 'eventId'),
    ticketId = param(req, 'ticketId');
  await mongoose.connection.transaction(async (session) => {
    const event = await EventModel.findOneAndUpdate(
      { _id: eventId, organizationId },
      { $inc: { revision: 1 } },
      { session },
    );
    if (!event) throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
    const count = await TicketModel.countDocuments({ eventId, organizationId }).session(session);
    if (event.status === 'published' && count <= 1)
      throw new AppError(409, 'LAST_TICKET', 'A published event must retain a ticket category');
    const removed = await TicketModel.deleteOne(
      { _id: ticketId, eventId, organizationId, registered: 0 },
      { session },
    );
    if (!removed.deletedCount)
      throw new AppError(409, 'TICKET_IN_USE', 'Ticket not found or already has participants');
  });
  res.status(204).end();
});
