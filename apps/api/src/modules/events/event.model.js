import { Schema, model } from 'mongoose';
const schema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    slug: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    description: String,
    category: String,
    startsAt: String,
    endsAt: String,
    timezone: String,
    mode: String,
    venue: String,
    organizerName: String,
    contactEmail: String,
    contactPhone: String,
    banner: String,
    logo: String,
    capacity: { type: Number, required: true },
    registered: { type: Number, default: 0 },
    registrationOpensAt: String,
    registrationClosesAt: String,
    landing: { type: Schema.Types.Mixed, required: true },
    form: { type: Schema.Types.Mixed, required: true },
    publishedAt: String,
    status: {
      type: String,
      enum: ['draft', 'published', 'unpublished', 'cancelled'],
      default: 'draft',
    },
    registrationState: { type: String, enum: ['open', 'closed'], default: 'open' },
    revision: { type: Number, default: 0 },
  },
  { timestamps: true },
);
schema.index({ organizationId: 1, createdAt: -1 });
schema.index({ organizationId: 1, status: 1, startsAt: 1 });
export const EventModel = model('Event', schema);
