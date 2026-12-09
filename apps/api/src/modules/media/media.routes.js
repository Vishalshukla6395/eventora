import { Router } from 'express';
import multer from 'multer';
import { v2 as cloudinary } from 'cloudinary';
import { Schema, model } from 'mongoose';
import { env } from '../../config/env.js';
import { tenant } from '../../middleware/auth.js';
import { AppError } from '../../errors/app-error.js';
const MediaAsset = model(
  'MediaAsset',
  new Schema(
    {
      organizationId: { type: Schema.Types.ObjectId, required: true, index: true },
      publicId: { type: String, required: true },
      url: String,
      bytes: Number,
    },
    { timestamps: true },
  ),
);
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) =>
    cb(null, ['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)),
});
cloudinary.config({
  cloud_name: env.CLOUDINARY_CLOUD_NAME,
  api_key: env.CLOUDINARY_API_KEY,
  api_secret: env.CLOUDINARY_API_SECRET,
});
export const mediaRoutes = Router();
mediaRoutes.post('/', upload.single('file'), async (req, res) => {
  const org = tenant(req);
  if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET)
    throw new AppError(
      503,
      'MEDIA_NOT_CONFIGURED',
      'Image uploads require Cloudinary configuration. You can use an HTTPS image URL.',
    );
  const file = req.file;
  if (!file)
    throw new AppError(422, 'IMAGE_REQUIRED', 'Choose a JPEG, PNG or WebP image under 5 MB');
  const b = file.buffer;
  const png = b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const jpeg = b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  const webp = b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP';
  if (!png && !jpeg && !webp)
    throw new AppError(422, 'INVALID_IMAGE', 'File contents do not match an allowed image format');
  const count = await MediaAsset.countDocuments({ organizationId: org });
  if (count >= 500) throw new AppError(422, 'MEDIA_LIMIT', 'Workspace media limit reached');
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
  });
  res.status(201).json({ data: { url: result.secure_url } });
});
