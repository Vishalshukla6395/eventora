import { Schema, model } from 'mongoose';
const schema = new Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    phone: { type: String, required: true },
    passwordHash: { type: String, required: true, select: false },
    logo: { type: String, default: '' },
    description: { type: String, default: '' },
    status: { type: String, enum: ['active', 'suspended'], default: 'active', index: true },
    suspensionReason: { type: String, default: '' },
    registrationFence: { type: Number, default: 0, select: false },
    uploadBytes: { type: Number, default: 0, select: false },
  },
  { timestamps: true },
);
schema.index({ createdAt: -1, _id: -1 });
schema.index({ status: 1, createdAt: -1 });
export const OrganizationModel = model('Organization', schema);
