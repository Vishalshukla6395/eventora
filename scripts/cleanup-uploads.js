import mongoose from 'mongoose';
import { connectDatabase } from '../apps/api/src/database/connect.js';
import { cleanupExpiredFiles } from '../apps/api/src/modules/uploads/upload.service.js';
await connectDatabase();
try {
  console.info(`Removed ${await cleanupExpiredFiles()} expired unclaimed uploads.`);
} finally {
  await mongoose.disconnect();
}
