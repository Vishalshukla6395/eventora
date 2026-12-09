import { Router } from 'express';
import { z } from 'zod';
import { eventInputSchema } from '@eventora/shared';
import { tenant } from '../../middleware/auth.js';
import { escapeRegex, pageResult, paginationSchema, param } from '../../middleware/http.js';
import { EventModel } from './event.model.js';
import { TicketModel } from '../tickets/ticket.model.js';
import { createEvent, updateEvent, ownedEvent, changeState, deleteEvent } from './event.service.js';
export const eventRoutes = Router();
eventRoutes.get('/', async (req, res) => {
  const q = paginationSchema
    .extend({
      status: z.enum(['all', 'draft', 'published', 'unpublished', 'cancelled']).default('all'),
    })
    .parse(req.query);
  const filter = {
    organizationId: tenant(req),
    ...(q.search ? { name: new RegExp(escapeRegex(q.search), 'i') } : {}),
    ...(q.status === 'all' ? {} : { status: q.status }),
  };
  const [items, total] = await Promise.all([
    EventModel.find(filter)
      .select('-form -landing')
      .sort({ createdAt: -1, _id: -1 })
      .skip((q.page - 1) * q.pageSize)
      .limit(q.pageSize)
      .lean(),
    EventModel.countDocuments(filter),
  ]);
  res.json({ data: pageResult(items, total, q.page, q.pageSize) });
});
eventRoutes.post('/', async (req, res) => {
  res.status(201).json({ data: await createEvent(tenant(req), eventInputSchema.parse(req.body)) });
});
eventRoutes.get('/:eventId', async (req, res) => {
  const event = await ownedEvent(tenant(req), param(req, 'eventId'));
  const tickets = await TicketModel.find({ eventId: event.id, organizationId: tenant(req) }).sort({
    createdAt: 1,
  });
  res.json({ data: { event, tickets } });
});
eventRoutes.put('/:eventId', async (req, res) => {
  const { revision, ...input } = z
    .object({ revision: z.number().int().min(0), input: eventInputSchema })
    .transform((v) => ({ revision: v.revision, ...v.input }))
    .parse(req.body);
  res.json({ data: await updateEvent(tenant(req), param(req, 'eventId'), revision, input) });
});
eventRoutes.post('/:eventId/actions', async (req, res) => {
  const { action } = z
    .object({ action: z.enum(['publish', 'unpublish', 'open', 'close', 'cancel']) })
    .parse(req.body);
  res.json({ data: await changeState(tenant(req), param(req, 'eventId'), action) });
});
eventRoutes.delete('/:eventId', async (req, res) => {
  await deleteEvent(tenant(req), param(req, 'eventId'));
  res.status(204).end();
});
