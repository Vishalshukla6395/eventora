import { Schema, model } from 'mongoose';

const schema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, required: true },
    eventId: { type: Schema.Types.ObjectId, required: true },
    fieldId: { type: String, required: true },
    tokenHash: { type: String, required: true, unique: true, select: false },
    sessionHash: { type: String, required: true, select: false },
    storageKey: { type: String, required: true, select: false },
    originalName: { type: String, required: true },
    mime: { type: String, required: true },
    bytes: { type: Number, required: true },
    registrationId: { type: Schema.Types.ObjectId, ref: 'Registration' },
    cleanupState: { type: String, enum: ['pending', 'deleting'], default: 'pending' },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true },
);
schema.index({ organizationId: 1, eventId: 1, registrationId: 1 });
schema.index({ sessionHash: 1, eventId: 1 });
schema.index({ expiresAt: 1, registrationId: 1 });
export const RegistrationFileModel = model('RegistrationFile', schema);
