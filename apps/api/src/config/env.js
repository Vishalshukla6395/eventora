import 'dotenv/config';
import { config } from 'dotenv';
import { z } from 'zod';
config({ path: 'apps/api/.env', quiet: true });
const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().default(4100),
    WEB_URL: z.url().default('http://127.0.0.1:5173'),
    MONGODB_URI: z.string().min(1),
    JWT_SECRET: z.string().min(32),
    COOKIE_SECURE: z
      .enum(['true', 'false'])
      .default('false')
      .transform((v) => v === 'true'),
    COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).default('lax'),
    TRUST_PROXY: z.coerce.number().int().min(0).default(0),
    UPLOAD_DIRECTORY: z.string().min(1).default('.local/registration-files'),
    MEDIA_PROVIDER: z.enum(['auto', 'local', 'cloudinary']).default('auto'),
    MEDIA_DIRECTORY: z.string().min(1).default('.local/event-images'),
    UPLOAD_QUOTA_MB: z.coerce.number().int().min(1).max(100000).default(250),
    SMTP_HOST: z.string().default(''),
    SMTP_PORT: z.coerce.number().default(587),
    SMTP_USER: z.string().default(''),
    SMTP_PASSWORD: z.string().default(''),
    EMAIL_FROM: z.string().default('Eventora <events@example.com>'),
    CLOUDINARY_CLOUD_NAME: z.string().default(''),
    CLOUDINARY_API_KEY: z.string().default(''),
    CLOUDINARY_API_SECRET: z.string().default(''),
  })
  .superRefine((v, ctx) => {
    if (v.NODE_ENV === 'production' && (!v.COOKIE_SECURE || !v.WEB_URL.startsWith('https://')))
      ctx.addIssue({ code: 'custom', message: 'Production requires HTTPS and secure cookies' });
    if (v.COOKIE_SAME_SITE === 'none' && !v.COOKIE_SECURE)
      ctx.addIssue({ code: 'custom', message: 'SameSite=None requires secure cookies' });
  });
export const env = schema.parse(process.env);
