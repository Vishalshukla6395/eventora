import { Schema, model } from 'mongoose';
const schema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, required: true },
    eventId: { type: Schema.Types.ObjectId, required: true },
    ticketId: { type: Schema.Types.ObjectId, required: true },
    registrationId: { type: String, required: true, unique: true },
    idempotencyKey: { type: String, required: true },
    payloadHash: { type: String, required: true, select: false },
    qrToken: { type: String, required: true, unique: true, select: false },
    name: String,
    email: String,
    phone: String,
    eventName: String,
    ticketName: String,
    eventStartsAt: String,
    eventTimezone: String,
    eventVenue: String,
    answers: { type: Schema.Types.Mixed, required: true },
    checkedInAt: Date,
  },
  { timestamps: true },
);
schema.index({ eventId: 1, email: 1 }, { unique: true });
schema.index({ eventId: 1, idempotencyKey: 1 }, { unique: true });
schema.index({ organizationId: 1, eventId: 1, createdAt: -1, _id: 1 });
schema.index({ organizationId: 1, eventId: 1, ticketId: 1, createdAt: -1, _id: 1 });
schema.index({ organizationId: 1, createdAt: -1, _id: -1 });
schema.index({ organizationId: 1, eventId: 1, name: 1, _id: 1 });
export const RegistrationModel = model('Registration', schema);
