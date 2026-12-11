import mongoose from 'mongoose';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { connectDatabase } from './database/connect.js';
import { logger } from './utils/logger.js';
import { cleanupExpiredFiles } from './modules/uploads/upload.service.js';
await connectDatabase();
await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
const server = createApp().listen(env.PORT, '0.0.0.0', () =>
  logger.info({ port: env.PORT }, 'Eventora API ready'),
);
const uploadCleanup = setInterval(() => {
  void cleanupExpiredFiles().catch(() =>
    logger.warn('Expired upload cleanup failed; retained for retry'),
  );
}, 15 * 60000);
uploadCleanup.unref();
async function shutdown() {
  clearInterval(uploadCleanup);
  server.close(async () => {
    await mongoose.disconnect();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10000).unref();
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
