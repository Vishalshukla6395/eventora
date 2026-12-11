import { writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import nodemailer from 'nodemailer';
import { v2 as cloudinary } from 'cloudinary';
import { env } from '../apps/api/src/config/env.js';

const live = process.argv.includes('--live');
const report = {
  checkedAt: new Date().toISOString(),
  smtp: {
    configured: Boolean(env.SMTP_HOST),
    status: 'not-configured',
    scope: 'Connection and authentication only; inbox delivery requires a recipient test.',
  },
  cloudinary: {
    configured: Boolean(
      env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET,
    ),
    status: 'not-configured',
    scope: 'Temporary image upload and deletion only when --live is provided.',
  },
};
if (report.smtp.configured) {
  report.smtp.status = 'configured-not-tested';
  if (live) {
    const transport = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      ...(env.SMTP_USER ? { auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD } } : {}),
      connectionTimeout: 10000,
      socketTimeout: 10000,
    });
    try {
      await transport.verify();
      report.smtp.status = 'connection-verified';
    } catch {
      report.smtp.status = 'connection-failed';
      process.exitCode = 1;
    } finally {
      transport.close();
    }
  }
}
if (report.cloudinary.configured) {
  report.cloudinary.status = 'configured-not-tested';
  if (live) {
    cloudinary.config({
      cloud_name: env.CLOUDINARY_CLOUD_NAME,
      api_key: env.CLOUDINARY_API_KEY,
      api_secret: env.CLOUDINARY_API_SECRET,
    });
    const publicId = `eventora/diagnostics/${randomBytes(16).toString('hex')}`;
    try {
      await cloudinary.uploader.upload(
        'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGOI8LgJAAJ1AXrGrOCkAAAAAElFTkSuQmCC',
        { public_id: publicId, resource_type: 'image', overwrite: false, timeout: 20000 },
      );
      report.cloudinary.status = 'upload-verified';
    } catch {
      report.cloudinary.status = 'upload-failed';
      process.exitCode = 1;
    } finally {
      try {
        await cloudinary.uploader.destroy(publicId, { resource_type: 'image', invalidate: true });
      } catch {
        report.cloudinary.cleanup = 'failed';
        process.exitCode = 1;
      }
    }
  }
}
writeFileSync('docs/integration-diagnostics.json', JSON.stringify(report, null, 2) + '\n');
console.info(JSON.stringify(report, null, 2));
