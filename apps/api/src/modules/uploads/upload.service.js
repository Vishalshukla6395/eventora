import { mkdir, writeFile, unlink } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import { env } from '../../config/env.js';
import { AppError } from '../../errors/app-error.js';
import { hashToken } from '../auth/auth.service.js';
import { RegistrationFileModel } from './upload.model.js';
import { OrganizationModel } from '../organizations/organization.model.js';

export const uploadDirectory = resolve(
  fileURLToPath(new URL('../../../../../', import.meta.url)),
  env.UPLOAD_DIRECTORY,
);
export function detectMime(buffer) {
  if (buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])))
    return 'image/png';
  if (buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255) return 'image/jpeg';
  if (buffer.subarray(0, 4).toString() === 'RIFF' && buffer.subarray(8, 12).toString() === 'WEBP')
    return 'image/webp';
  if (
    buffer.subarray(0, 5).toString() === '%PDF-' &&
    /%%EOF\s*$/.test(buffer.subarray(-1024).toString('latin1'))
  ) {
    if (/\/(JavaScript|JS|Launch|EmbeddedFile|OpenAction|AA)\b/i.test(buffer.toString('latin1')))
      return null;
    return 'application/pdf';
  }
  return null;
}
export function uploadSession(req, res) {
  let secret = req.cookies?.eventora_upload_session;
  if (typeof secret !== 'string' || !/^[a-f0-9]{64}$/.test(secret)) {
    secret = randomBytes(32).toString('hex');
    res.cookie('eventora_upload_session', secret, {
      httpOnly: true,
      secure: env.COOKIE_SECURE,
      sameSite: 'lax',
      path: '/api/v1',
      maxAge: 2 * 3600000,
    });
  }
  return hashToken(secret);
}
export async function storeRegistrationFile(event, field, file, sessionHash) {
  if (!file) throw new AppError(422, 'FILE_REQUIRED', 'Choose a PDF, JPEG, PNG or WebP file');
  const mime = detectMime(file.buffer);
  if (
    !mime ||
    mime !== file.mimetype ||
    !(field.acceptedTypes || ['application/pdf', 'image/jpeg', 'image/png', 'image/webp']).includes(
      mime,
    )
  )
    throw new AppError(
      422,
      'INVALID_FILE',
      'The file contents or format are not allowed for this question',
    );
  if (file.size > (field.maxFileSizeMB || 5) * 1024 * 1024)
    throw new AppError(422, 'FILE_TOO_LARGE', `Choose a file under ${field.maxFileSizeMB || 5} MB`);
  if ((await RegistrationFileModel.countDocuments({ sessionHash, eventId: event._id })) >= 80)
    throw new AppError(429, 'UPLOAD_LIMIT', 'Upload limit reached for this event');
  const secret = randomBytes(32).toString('hex'),
    storageKey = randomBytes(32).toString('hex');
  await mkdir(uploadDirectory, { recursive: true });
  await writeFile(join(uploadDirectory, storageKey), file.buffer, { flag: 'wx', mode: 0o600 });
  try {
    const asset = await mongoose.connection.transaction(async (session) => {
      const quota = await OrganizationModel.updateOne(
        {
          _id: event.organizationId,
          status: { $ne: 'suspended' },
          $expr: {
            $lte: [
              { $add: [{ $ifNull: ['$uploadBytes', 0] }, file.size] },
              env.UPLOAD_QUOTA_MB * 1024 * 1024,
            ],
          },
        },
        { $inc: { uploadBytes: file.size } },
        { session },
      );
      if (!quota.modifiedCount)
        throw new AppError(
          413,
          'WORKSPACE_STORAGE_LIMIT',
          'This workspace cannot accept more files. Contact the organizer.',
        );
      const [saved] = await RegistrationFileModel.create(
        [
          {
            organizationId: event.organizationId,
            eventId: event._id,
            fieldId: field.id,
            tokenHash: hashToken(secret),
            sessionHash,
            storageKey,
            originalName:
              file.originalname.replace(/[^a-zA-Z0-9._ ()-]/g, '_').slice(-160) || 'attachment',
            mime,
            bytes: file.size,
            expiresAt: new Date(Date.now() + 2 * 3600000),
          },
        ],
        { session },
      );
      return saved;
    });
    return { token: secret, name: asset.originalName, bytes: asset.bytes, mime: asset.mime };
  } catch (error) {
    await unlink(join(uploadDirectory, storageKey)).catch(() => {});
    throw error;
  }
}
export async function resolveFiles(event, answers, sessionSecret, session) {
  const files = new Map();
  for (const field of event.form.filter((f) => f.type === 'file' && answers[f.id])) {
    if (typeof sessionSecret !== 'string' || !/^[a-f0-9]{64}$/.test(sessionSecret))
      throw new AppError(422, 'INVALID_FILE', 'Upload the file again in this browser');
    const file = await RegistrationFileModel.findOne({
      organizationId: event.organizationId,
      eventId: event._id,
      fieldId: field.id,
      tokenHash: hashToken(answers[field.id]),
      sessionHash: hashToken(sessionSecret),
      registrationId: { $exists: false },
      cleanupState: { $ne: 'deleting' },
      expiresAt: { $gt: new Date() },
    }).session(session);
    if (!file)
      throw new AppError(
        422,
        'INVALID_FILE',
        'The upload expired or does not belong to this form. Upload it again.',
      );
    files.set(field.id, file);
  }
  return files;
}
export function fileSnapshot(file) {
  return { fileId: String(file._id), name: file.originalName, mime: file.mime, bytes: file.bytes };
}
export async function cleanupExpiredFiles(now = new Date()) {
  let removed = 0;
  const cursor = RegistrationFileModel.find({
    registrationId: { $exists: false },
    expiresAt: { $lte: now },
  })
    .select('+storageKey')
    .cursor();
  for await (const file of cursor) {
    // Claim cleanup in Mongo first. A concurrent registration writes the same document,
    // so transaction conflict handling prevents unlinking a newly claimed attachment.
    const claimed = await RegistrationFileModel.findOneAndUpdate(
      { _id: file._id, registrationId: { $exists: false }, expiresAt: { $lte: now } },
      { $set: { cleanupState: 'deleting' } },
      { returnDocument: 'after' },
    ).select('+storageKey');
    if (!claimed) continue;
    await unlink(join(uploadDirectory, claimed.storageKey)).catch((error) => {
      if (error.code !== 'ENOENT') throw error;
    });
    removed += await mongoose.connection.transaction(async (session) => {
      const deleted = await RegistrationFileModel.deleteOne(
        { _id: claimed._id, registrationId: { $exists: false }, cleanupState: 'deleting' },
        { session },
      );
      if (deleted.deletedCount)
        await OrganizationModel.updateOne(
          { _id: claimed.organizationId },
          [
            {
              $set: {
                uploadBytes: {
                  $max: [0, { $subtract: [{ $ifNull: ['$uploadBytes', 0] }, claimed.bytes] }],
                },
              },
            },
          ],
          { session, updatePipeline: true },
        );
      return deleted.deletedCount;
    });
  }
  return removed;
}
