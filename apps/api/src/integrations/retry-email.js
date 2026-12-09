import mongoose from 'mongoose';
import { connectDatabase } from '../database/connect.js';
import { EmailDeliveryModel } from './email.model.js';
import { deliverConfirmation } from './email.service.js';
await connectDatabase();
const deliveries = await EmailDeliveryModel.find({
  status: { $in: ['pending', 'failed'] },
  attempts: { $lt: 10 },
}).limit(100);
for (const delivery of deliveries) await deliverConfirmation(String(delivery.registrationId));
console.info(`Processed ${deliveries.length} pending/failed email deliveries.`);
await mongoose.disconnect();
