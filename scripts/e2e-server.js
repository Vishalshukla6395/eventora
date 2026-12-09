import { randomBytes } from 'node:crypto';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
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
  COOKIE_SECURE: 'false',
  TRUST_PROXY: '0',
});
const { connectDatabase } = await import('../apps/api/src/database/connect.js');
const { createApp } = await import('../apps/api/src/app.js');
await connectDatabase();
await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
const server = createApp().listen(4101, '127.0.0.1', () =>
  console.info('Isolated browser-test API ready on 4101.'),
);
async function stop() {
  server.close();
  await mongoose.disconnect();
  await repl.stop();
  process.exit(0);
}
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
