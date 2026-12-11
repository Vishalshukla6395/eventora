import { Router } from 'express';
import { Types } from 'mongoose';
import { tenant } from '../../middleware/auth.js';
import { param } from '../../middleware/http.js';
import { ownedEvent } from '../events/event.service.js';
import { EventModel } from '../events/event.model.js';
import { TicketModel } from '../tickets/ticket.model.js';
import { RegistrationModel } from '../registrations/registration.model.js';
export const analyticsRoutes = Router();
async function trend(organizationId, eventId) {
  const since = new Date();
  since.setUTCHours(0, 0, 0, 0);
  since.setUTCDate(since.getUTCDate() - 29);
  const rows = await RegistrationModel.aggregate([
    {
      $match: {
        organizationId: new Types.ObjectId(organizationId),
        ...(eventId ? { eventId: new Types.ObjectId(eventId) } : {}),
        createdAt: { $gte: since },
      },
    },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'UTC' } },
        registrations: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
  ]);
  const byDate = new Map(rows.map((r) => [r._id, r.registrations]));
  return Array.from({ length: 30 }, (_, i) => {
    const date = new Date(since.getTime() + i * 86400000).toISOString().slice(0, 10);
    return { date, registrations: byDate.get(date) || 0 };
  });
}
analyticsRoutes.get('/dashboard', async (req, res) => {
  const org = tenant(req),
    now = new Date().toISOString();
  const [stats, totalRegistrations, recentRegistrations, upcoming, chart, past] = await Promise.all(
    [
      EventModel.aggregate([
        { $match: { organizationId: new Types.ObjectId(org) } },
        {
          $group: {
            _id: null,
            totalEvents: { $sum: 1 },
            activeEvents: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $eq: ['$status', 'published'] },
                      { $ne: ['$moderationStatus', 'taken_down'] },
                      { $gt: ['$endsAt', now] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
            upcomingEvents: { $sum: { $cond: [{ $gt: ['$startsAt', now] }, 1, 0] } },
            pastEvents: {
              $sum: {
                $cond: [{ $and: [{ $ne: ['$endsAt', ''] }, { $lte: ['$endsAt', now] }] }, 1, 0],
              },
            },
          },
        },
      ]),
      RegistrationModel.countDocuments({ organizationId: org }),
      RegistrationModel.find({ organizationId: org })
        .select('name email eventName ticketName registrationId createdAt')
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
      EventModel.find({ organizationId: org, startsAt: { $gt: now }, status: { $ne: 'cancelled' } })
        .select('-form -landing')
        .sort({ startsAt: 1 })
        .limit(4)
        .lean(),
      trend(org),
      EventModel.find({ organizationId: org, endsAt: { $gt: '', $lte: now } })
        .select('name category startsAt endsAt registered status')
        .sort({ endsAt: -1 })
        .limit(4)
        .lean(),
    ],
  );
  const counts = stats[0] || { totalEvents: 0, activeEvents: 0, upcomingEvents: 0, pastEvents: 0 };
  res.json({
    data: { ...counts, totalRegistrations, recentRegistrations, upcoming, past, trend: chart },
  });
});
analyticsRoutes.get('/events/:eventId/analytics', async (req, res) => {
  const org = tenant(req),
    eventId = param(req, 'eventId');
  const event = await ownedEvent(org, eventId);
  const [tickets, chart] = await Promise.all([
    TicketModel.find({ organizationId: org, eventId }).select('name capacity registered').lean(),
    trend(org, eventId),
  ]);
  res.json({
    data: {
      registered: event.registered,
      remaining: Math.max(0, event.capacity - event.registered),
      capacity: event.capacity,
      tickets,
      trend: chart,
    },
  });
});
