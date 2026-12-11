import { Router } from 'express';
import { tenant } from '../../middleware/auth.js';
import { param } from '../../middleware/http.js';
import { ownedEvent } from '../events/event.service.js';
import { RegistrationModel } from '../registrations/registration.model.js';
import { EmailDeliveryModel } from '../../integrations/email.model.js';
import { deliverConfirmation } from '../../integrations/email.service.js';
import { AppError } from '../../errors/app-error.js';
import { join } from 'node:path';
import { RegistrationFileModel } from '../uploads/upload.model.js';
import { uploadDirectory } from '../uploads/upload.service.js';
import {
  listParticipants,
  participantQuery,
  participantFilter,
  participantSort,
  csvCell,
} from './participant.service.js';
export const participantRoutes = Router({ mergeParams: true });
participantRoutes.get('/:participantId/files/:fileId', async (req, res, next) => {
  const org = tenant(req),
    eventId = param(req, 'eventId'),
    participantId = param(req, 'participantId');
  await ownedEvent(org, eventId);
  const file = await RegistrationFileModel.findOne({
    _id: param(req, 'fileId'),
    organizationId: org,
    eventId,
    registrationId: participantId,
  }).select('+storageKey');
  if (!file) throw new AppError(404, 'FILE_NOT_FOUND', 'Attachment not found');
  res.set({
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'; sandbox",
  });
  res.type('application/octet-stream');
  res.download(
    join(uploadDirectory, file.storageKey),
    file.originalName,
    { dotfiles: 'allow' },
    (error) => {
      if (error && !res.headersSent)
        next(new AppError(404, 'FILE_NOT_FOUND', 'Attachment is no longer available'));
    },
  );
});
participantRoutes.get('/', async (req, res) => {
  const org = tenant(req),
    eventId = param(req, 'eventId');
  await ownedEvent(org, eventId);
  res.json({ data: await listParticipants(org, eventId, participantQuery.parse(req.query)) });
});
participantRoutes.get('/export', async (req, res) => {
  const org = tenant(req),
    eventId = param(req, 'eventId');
  await ownedEvent(org, eventId);
  const q = participantQuery.parse(req.query);
  // A cursor avoids loading the participant collection into memory. Snapshots are exported per row.
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="eventora-participants.csv"');
  res.write(
    '\ufeff' +
      [
        'Registration ID',
        'Name',
        'Email',
        'Phone',
        'Ticket',
        'Registered at',
        'All submitted fields (JSON)',
      ]
        .map(csvCell)
        .join(',') +
      '\r\n',
  );
  const cursor = RegistrationModel.find(participantFilter(org, eventId, q))
    .sort(participantSort(q.sort))
    .select('-idempotencyKey')
    .lean()
    .cursor();
  try {
    for await (const row of cursor) {
      if (res.destroyed) break;
      const line =
        [
          row.registrationId,
          row.name,
          row.email,
          row.phone,
          row.ticketName,
          row.createdAt.toISOString(),
          JSON.stringify(row.answers),
        ]
          .map(csvCell)
          .join(',') + '\r\n';
      if (!res.write(line))
        await new Promise((resolve) => {
          const done = () => {
            res.off('drain', done);
            res.off('close', done);
            resolve();
          };
          res.once('drain', done);
          res.once('close', done);
        });
    }
  } finally {
    await cursor.close();
  }
  res.end();
});
participantRoutes.post('/:participantId/email', async (req, res) => {
  const org = tenant(req),
    eventId = param(req, 'eventId'),
    participantId = param(req, 'participantId');
  await ownedEvent(org, eventId);
  const participant = await RegistrationModel.exists({
    _id: participantId,
    eventId,
    organizationId: org,
  });
  if (!participant) throw new AppError(404, 'PARTICIPANT_NOT_FOUND', 'Participant not found');
  const delivery = await EmailDeliveryModel.findOne({
    registrationId: participantId,
    organizationId: org,
  });
  if (delivery?.lastAttemptAt && delivery.lastAttemptAt.getTime() > Date.now() - 60000)
    throw new AppError(429, 'RETRY_LATER', 'Wait a minute before retrying delivery');
  await deliverConfirmation(participantId);
  res.json({
    data: await EmailDeliveryModel.findOne({
      registrationId: participantId,
      organizationId: org,
    }).select('status attempts sentAt'),
  });
});
