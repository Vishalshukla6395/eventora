import { Schema, model } from 'mongoose';
const schema = new Schema(
  {
    registrationId: { type: Schema.Types.ObjectId, required: true, unique: true },
    organizationId: { type: Schema.Types.ObjectId, required: true },
    status: { type: String, enum: ['pending', 'sending', 'sent', 'failed'], default: 'pending' },
    attempts: { type: Number, default: 0 },
    lastAttemptAt: Date,
    sentAt: Date,
  },
  { timestamps: true },
);
schema.index({ status: 1, lastAttemptAt: 1 });
export const EmailDeliveryModel = model('EmailDelivery', schema);
