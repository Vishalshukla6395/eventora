import { randomBytes } from 'node:crypto';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const repl = await MongoMemoryReplSet.create({
  binary: { version: '8.0.17' },
  replSet: { count: 1 },
});
Object.assign(process.env, {
  NODE_ENV: 'test',
  PORT: '4101',
  WEB_URL: 'http://127.0.0.1:5174',
  MONGODB_URI: repl.getUri('eventora_e2e'),
  JWT_SECRET: randomBytes(48).toString('hex'),
  SMTP_HOST: '',
  CLOUDINARY_CLOUD_NAME: '',
  CLOUDINARY_API_KEY: '',
  CLOUDINARY_API_SECRET: '',
  MEDIA_PROVIDER: 'auto',
  MEDIA_DIRECTORY: `.local/e2e-media-${process.pid}`,
  COOKIE_SECURE: 'false',
  TRUST_PROXY: '0',
  UPLOAD_DIRECTORY: `.local/e2e-uploads-${process.pid}`,
});
const { connectDatabase } = await import('../apps/api/src/database/connect.js');
const { createApp } = await import('../apps/api/src/app.js');
await connectDatabase();
await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
const bcrypt = (await import('bcrypt')).default;
const { AdminModel } = await import('../apps/api/src/modules/admin/admin.model.js');
const { OrganizationModel } =
  await import('../apps/api/src/modules/organizations/organization.model.js');
const passwordHash = await bcrypt.hash('Isolated-browser-test-password-99', 12);
await AdminModel.create([
  { name: 'Test platform owner', email: 'owner@eventora.test', passwordHash, role: 'owner' },
  { name: 'Test auditor', email: 'auditor@eventora.test', passwordHash, role: 'auditor' },
]);
await OrganizationModel.insertMany(
  Array.from({ length: 13 }, (_, index) => ({
    name: `Fixture organization ${index + 1}`,
    email: `fixture-${index}@example.test`,
    phone: '+919999999999',
    passwordHash,
  })),
);
const server = createApp().listen(4101, '127.0.0.1', () =>
  console.info('Isolated browser-test API ready on 4101.'),
);
async function stop() {
  server.close();
  await mongoose.disconnect();
  await repl.stop();
  const { rm } = await import('node:fs/promises');
  await rm(process.env.UPLOAD_DIRECTORY, { recursive: true, force: true });
  const ownedMediaDirectory = resolve(
    fileURLToPath(new URL('../', import.meta.url)),
    `.local/e2e-media-${process.pid}`,
  );
  if (resolve(process.env.MEDIA_DIRECTORY) !== ownedMediaDirectory)
    throw new Error('Refusing to clean an unexpected media directory');
  await rm(ownedMediaDirectory, { recursive: true, force: true });
  process.exit(0);
}
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
