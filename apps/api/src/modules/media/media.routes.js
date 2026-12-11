import { Router } from 'express';
import multer from 'multer';
import { v2 as cloudinary } from 'cloudinary';
import { Schema, model } from 'mongoose';
import { randomBytes } from 'node:crypto';
import { mkdir, writeFile, unlink } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from '../../config/env.js';
import { tenant } from '../../middleware/auth.js';
import { AppError } from '../../errors/app-error.js';
import { detectMime } from '../uploads/upload.service.js';
const MediaAsset = model(
  'MediaAsset',
  new Schema(
    {
      organizationId: { type: Schema.Types.ObjectId, required: true, index: true },
      publicId: { type: String, required: true, index: true },
      url: String,
      bytes: Number,
      provider: { type: String, enum: ['local', 'cloudinary'], default: 'cloudinary' },
      mimeType: String,
    },
    { timestamps: true },
  ),
);
export const mediaDirectory = resolve(
  fileURLToPath(new URL('../../../../../', import.meta.url)),
  env.MEDIA_DIRECTORY,
);
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 0 },
  fileFilter: (_req, file, cb) =>
    cb(null, ['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)),
});
cloudinary.config({
  cloud_name: env.CLOUDINARY_CLOUD_NAME,
  api_key: env.CLOUDINARY_API_KEY,
  api_secret: env.CLOUDINARY_API_SECRET,
});
export const mediaRoutes = Router();
export const publicMediaRoutes = Router();
// These assets are public event artwork, never participant attachments.
publicMediaRoutes.get('/:assetId', async (req, res, next) => {
  if (!/^[a-f0-9]{64}$/.test(req.params.assetId))
    throw new AppError(404, 'IMAGE_NOT_FOUND', 'Image not found');
  const asset = await MediaAsset.findOne({
    provider: 'local',
    publicId: req.params.assetId,
  }).lean();
  if (!asset) throw new AppError(404, 'IMAGE_NOT_FOUND', 'Image not found');
  res.type(asset.mimeType).set('Cache-Control', 'public, max-age=31536000, immutable');
  res.sendFile(resolve(mediaDirectory, asset.publicId), { dotfiles: 'allow' }, (error) => {
    if (error && res.headersSent) return next(error);
    if (error) {
      res.removeHeader('Cache-Control');
      res.removeHeader('Content-Type');
      next(new AppError(404, 'IMAGE_NOT_FOUND', 'Image not found'));
    }
  });
});
mediaRoutes.post('/', upload.single('file'), async (req, res) => {
  const org = tenant(req);
  const cloudConfigured = Boolean(
    env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET,
  );
  const provider =
    env.MEDIA_PROVIDER === 'auto' ? (cloudConfigured ? 'cloudinary' : 'local') : env.MEDIA_PROVIDER;
  if (provider === 'cloudinary' && !cloudConfigured)
    throw new AppError(
      503,
      'MEDIA_NOT_CONFIGURED',
      'Cloudinary credentials are incomplete. Configure them or select local image storage.',
    );
  const file = req.file;
  if (!file)
    throw new AppError(422, 'IMAGE_REQUIRED', 'Choose a JPEG, PNG or WebP image under 5 MB');
  const b = file.buffer;
  if (
    !['image/png', 'image/jpeg', 'image/webp'].includes(detectMime(b)) ||
    detectMime(b) !== file.mimetype
  )
    throw new AppError(422, 'INVALID_IMAGE', 'File contents do not match an allowed image format');
  const count = await MediaAsset.countDocuments({ organizationId: org });
  if (count >= 500) throw new AppError(422, 'MEDIA_LIMIT', 'Workspace media limit reached');
  if (provider === 'local') {
    const publicId = randomBytes(32).toString('hex');
    const directory = mediaDirectory;
    const path = resolve(directory, publicId);
    const url = `/api/v1/media/assets/${publicId}`;
    await mkdir(directory, { recursive: true, mode: 0o700 });
    await writeFile(path, b, { flag: 'wx', mode: 0o600 });
    try {
      await MediaAsset.create({
        organizationId: org,
        publicId,
        url,
        bytes: file.size,
        provider,
        mimeType: file.mimetype,
      });
    } catch (error) {
      await unlink(path).catch(() => {});
      throw error;
    }
    return res.status(201).json({ data: { url } });
  }
  const result = await new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: `eventora/${org}`,
        resource_type: 'image',
        allowed_formats: ['jpg', 'png', 'webp'],
        transformation: [{ width: 2400, height: 1600, crop: 'limit' }],
        timeout: 20000,
      },
      (error, result) => {
        if (error || !result)
          reject(new AppError(502, 'UPLOAD_FAILED', 'Image upload failed. Try again.'));
        else resolve(result);
      },
    );
    stream.end(b);
  });
  await MediaAsset.create({
    organizationId: org,
    publicId: result.public_id,
    url: result.secure_url,
    bytes: file.size,
    provider,
    mimeType: file.mimetype,
  });
  res.status(201).json({ data: { url: result.secure_url } });
});
