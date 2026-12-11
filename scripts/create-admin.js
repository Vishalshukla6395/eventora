import { randomBytes } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import { z } from 'zod';
import { env } from '../apps/api/src/config/env.js';
import { connectDatabase } from '../apps/api/src/database/connect.js';
import { AdminModel } from '../apps/api/src/modules/admin/admin.model.js';

const demo = process.argv.includes('--demo');
if (
  demo &&
  (env.NODE_ENV === 'production' ||
    process.env.SEED_DEMO !== 'true' ||
    !new URL(env.MONGODB_URI).pathname.endsWith('_demo'))
)
  throw new Error('Demo administrators require the dedicated local demo database.');
const input = z
  .object({
    email: z.email(),
    name: z.string().min(2),
    role: z.enum(['owner', 'moderator', 'auditor']),
    password: z
      .string()
      .min(14)
      .max(72)
      .refine((value) => Buffer.byteLength(value) <= 72),
  })
  .parse({
    email: process.env.ADMIN_EMAIL || (demo ? 'admin@eventora.demo' : ''),
    name: process.env.ADMIN_NAME || 'Platform administrator',
    role: process.env.ADMIN_ROLE || 'owner',
    password: process.env.ADMIN_PASSWORD || (demo ? randomBytes(24).toString('base64url') : ''),
  });
await connectDatabase();
try {
  await AdminModel.init();
  const existing = await AdminModel.exists({ email: input.email.toLowerCase() });
  if (existing) console.info('Administrator already exists; no credentials or role changed.');
  else {
    await AdminModel.create({
      name: input.name,
      email: input.email.toLowerCase(),
      role: input.role,
      passwordHash: await bcrypt.hash(input.password, 12),
    });
    if (demo) {
      mkdirSync('.local', { recursive: true });
      writeFileSync(
        '.local/admin-access.txt',
        `Email: ${input.email}\nPassword: ${input.password}\nRole: ${input.role}\n`,
        { mode: 0o600 },
      );
      console.info('Demo administrator created. Credentials: ignored .local/admin-access.txt');
    } else console.info('Administrator created. No public signup endpoint is provided.');
  }
} finally {
  await mongoose.disconnect();
}
