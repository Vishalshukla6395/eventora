import mongoose from 'mongoose';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { connectDatabase } from './database/connect.js';
import { logger } from './utils/logger.js';
await connectDatabase();
await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
const server = createApp().listen(env.PORT, '0.0.0.0', () =>
  logger.info({ port: env.PORT }, 'Eventora API ready'),
);
async function shutdown() {
  server.close(async () => {
    await mongoose.disconnect();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10000).unref();
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
