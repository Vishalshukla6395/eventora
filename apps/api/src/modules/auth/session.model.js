import { Schema, model } from 'mongoose';
const schema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    tokenHash: { type: String, required: true, unique: true },
    previousHashes: { type: [String], default: [] },
    expiresAt: { type: Date, required: true },
    revokedAt: Date,
  },
  { timestamps: true },
);
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
schema.index({ previousHashes: 1 });
export const SessionModel = model('Session', schema);
