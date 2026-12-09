import { Schema, model } from 'mongoose';
const schema = new Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    phone: { type: String, required: true },
    passwordHash: { type: String, required: true, select: false },
    logo: { type: String, default: '' },
    description: { type: String, default: '' },
  },
  { timestamps: true },
);
export const OrganizationModel = model('Organization', schema);
