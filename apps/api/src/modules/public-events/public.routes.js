import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import QRCode from 'qrcode';
import { EventModel } from '../events/event.model.js';
import { TicketModel } from '../tickets/ticket.model.js';
import { RegistrationModel } from '../registrations/registration.model.js';
import { EmailDeliveryModel } from '../../integrations/email.model.js';
import { registrationInput, registerParticipant } from '../registrations/registration.service.js';
import { AppError } from '../../errors/app-error.js';
import { env } from '../../config/env.js';
export const publicRoutes = Router();
const slugSchema = z.string().regex(/^[a-z0-9-]{1,100}$/);
publicRoutes.get('/events/:slug', async (req, res) => {
  const slug = slugSchema.parse(req.params.slug);
  const event = await EventModel.findOne({
    slug,
    $or: [{ status: 'published' }, { status: 'cancelled', publishedAt: { $exists: true } }],
  })
    .select('-organizationId -__v -createdAt -updatedAt -publishedAt')
    .lean();
  if (!event)
    throw new AppError(404, 'EVENT_NOT_FOUND', 'This event is unavailable or not published');
  const tickets = await TicketModel.find({ eventId: event._id })
    .select('name description capacity registered eventId')
    .sort({ createdAt: 1 })
    .lean();
  res.setHeader('Cache-Control', 'no-store');
  res.json({ data: { event, tickets } });
});
const limiter = rateLimit({
  windowMs: 15 * 60000,
  limit: env.NODE_ENV === 'test' ? 1000 : 60,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many registration attempts. Please try again later.',
    },
  },
});
publicRoutes.post('/events/:slug/registrations', limiter, async (req, res) => {
  const result = await registerParticipant(
    slugSchema.parse(req.params.slug),
    registrationInput.parse(req.body),
  );
  res.status(result.replay ? 200 : 201).json({ data: result });
});
const qrTokenSchema = z.string().regex(/^[a-f0-9]{64}$/);
publicRoutes.get('/tickets/:token/qr', async (req, res) => {
  const token = qrTokenSchema.parse(req.params.token);
  if (!(await RegistrationModel.exists({ qrToken: token })))
    throw new AppError(404, 'TICKET_NOT_FOUND', 'Ticket not found');
  const svg = await QRCode.toString(`${env.WEB_URL}/ticket/${token}`, {
    type: 'svg',
    margin: 2,
    width: 220,
  });
  res.type('image/svg+xml').set('Cache-Control', 'no-store').send(svg);
});
publicRoutes.get('/tickets/:token', async (req, res) => {
  const token = qrTokenSchema.parse(req.params.token);
  const reg = await RegistrationModel.findOne({ qrToken: token })
    .select('registrationId name eventName ticketName eventStartsAt eventVenue eventId')
    .lean();
  if (!reg) throw new AppError(404, 'TICKET_NOT_FOUND', 'Ticket not found');
  const [event, delivery] = await Promise.all([
    EventModel.findById(reg.eventId).select('status'),
    EmailDeliveryModel.findOne({ registrationId: reg._id }).select('status'),
  ]);
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.json({
    data: {
      ...reg,
      status: event?.status === 'cancelled' ? 'cancelled' : 'confirmed',
      emailStatus: delivery?.status || 'pending',
    },
  });
});
function xml(value) {
  return value.replace(
    /[<>&"']/g,
    (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[c],
  );
}
publicRoutes.get('/tickets/:token/download', async (req, res) => {
  const token = qrTokenSchema.parse(req.params.token);
  const reg = await RegistrationModel.findOne({ qrToken: token });
  if (!reg) throw new AppError(404, 'TICKET_NOT_FOUND', 'Ticket not found');
  const qr = await QRCode.toString(`${env.WEB_URL}/ticket/${token}`, { type: 'svg', margin: 1 });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="420" viewBox="0 0 800 420"><rect width="800" height="420" rx="20" fill="#fafaff"/><rect width="800" height="12" fill="#5345da"/><g font-family="sans-serif" fill="#202030"><text x="40" y="65" font-size="24" font-weight="700">eventora / YOUR EVENT TICKET</text><text x="40" y="135" font-size="25">${xml(reg.eventName.slice(0, 35))}</text><text x="40" y="185" font-size="20">${xml(reg.name.slice(0, 35))}</text><text x="40" y="225" font-size="17">${xml(reg.ticketName.slice(0, 35))} · FREE</text><text x="40" y="275" font-size="16">${xml(reg.eventStartsAt)}</text><text x="40" y="310" font-size="14">${xml(reg.eventVenue.slice(0, 55))}</text><text x="40" y="375" font-size="16">${xml(reg.registrationId)}</text></g><svg x="570" y="130" width="190" height="190" viewBox="0 0 100 100">${qr.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '')}</svg></svg>`;
  // Preserve QR viewBox: QRCode uses matrix module coordinates rather than a 100x100 grid.
  const viewBox = /viewBox="([^"]+)"/.exec(qr)?.[1] || '0 0 37 37';
  res.setHeader('Content-Disposition', `attachment; filename="${reg.registrationId}.svg"`);
  res.type('image/svg+xml').setHeader('Cache-Control', 'no-store');
  res.send(svg.replace('viewBox="0 0 100 100"', `viewBox="${viewBox}"`));
});
