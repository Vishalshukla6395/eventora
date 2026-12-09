import { z } from 'zod';
import { RegistrationModel } from '../registrations/registration.model.js';
import { EmailDeliveryModel } from '../../integrations/email.model.js';
import { paginationSchema, objectId, escapeRegex, pageResult } from '../../middleware/http.js';
export const participantQuery = paginationSchema
  .extend({
    ticketId: z.union([z.literal(''), objectId]).default(''),
    from: z.union([z.literal(''), z.iso.date()]).default(''),
    to: z.union([z.literal(''), z.iso.date()]).default(''),
    sort: z.enum(['newest', 'oldest', 'name']).default('newest'),
  })
  .refine((v) => !v.from || !v.to || v.from <= v.to, 'Start date must be before end date');
export function participantFilter(organizationId, eventId, q) {
  return {
    organizationId,
    eventId,
    ...(q.ticketId ? { ticketId: q.ticketId } : {}),
    ...(q.search
      ? {
          $or: ['name', 'email', 'phone'].map((key) => ({
            [key]: new RegExp(escapeRegex(q.search), 'i'),
          })),
        }
      : {}),
    ...(q.from || q.to
      ? {
          createdAt: {
            ...(q.from ? { $gte: new Date(`${q.from}T00:00:00.000Z`) } : {}),
            ...(q.to ? { $lt: new Date(Date.parse(`${q.to}T00:00:00.000Z`) + 86400000) } : {}),
          },
        }
      : {}),
  };
}
export const participantSort = (sort) =>
  sort === 'name' ? { name: 1, _id: 1 } : { createdAt: sort === 'oldest' ? 1 : -1, _id: 1 };
export async function listParticipants(organizationId, eventId, q) {
  const filter = participantFilter(organizationId, eventId, q);
  const [items, total] = await Promise.all([
    RegistrationModel.find(filter)
      .sort(participantSort(q.sort))
      .skip((q.page - 1) * q.pageSize)
      .limit(q.pageSize)
      .select('-idempotencyKey -__v')
      .lean(),
    RegistrationModel.countDocuments(filter),
  ]);
  const deliveries = await EmailDeliveryModel.find({
    organizationId,
    registrationId: { $in: items.map((r) => r._id) },
  })
    .select('registrationId status')
    .lean();
  const statuses = new Map(deliveries.map((d) => [String(d.registrationId), d.status]));
  return pageResult(
    items.map((r) => ({ ...r, emailStatus: statuses.get(String(r._id)) || 'pending' })),
    total,
    q.page,
    q.pageSize,
  );
}
export function csvCell(value) {
  let text = Array.isArray(value) ? value.join('; ') : String(value ?? '');
  const firstVisible = [...text].find((char) => char.charCodeAt(0) > 32 && char.trim() !== '');
  if (['=', '+', '@', '-'].includes(firstVisible) || ['\t', '\r', '\n'].includes(text[0]))
    text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}
