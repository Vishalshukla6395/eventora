import { Schema, model } from 'mongoose';

const adminSchema = new Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['owner', 'moderator', 'auditor'], required: true },
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
);
export const AdminModel = model('Admin', adminSchema);

const sessionSchema = new Schema(
  {
    adminId: { type: Schema.Types.ObjectId, ref: 'Admin', required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    previousHashes: { type: [String], default: [] },
    expiresAt: { type: Date, required: true },
    revokedAt: Date,
  },
  { timestamps: true },
);
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
sessionSchema.index({ previousHashes: 1 });
export const AdminSessionModel = model('AdminSession', sessionSchema);

const auditSchema = new Schema(
  {
    adminId: { type: Schema.Types.ObjectId, ref: 'Admin', required: true },
    actorName: String,
    action: { type: String, required: true },
    targetId: { type: Schema.Types.ObjectId, required: true },
    reason: { type: String, required: true },
    before: String,
    after: String,
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
auditSchema.index({ createdAt: -1, _id: -1 });
export const AuditLogModel = model('AuditLog', auditSchema);
