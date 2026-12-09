import { Schema, model } from 'mongoose';
const schema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, required: true },
    eventId: { type: Schema.Types.ObjectId, ref: 'Event', required: true },
    name: { type: String, required: true },
    description: { type: String, default: '' },
    capacity: { type: Number, required: true },
    registered: { type: Number, default: 0 },
  },
  { timestamps: true },
);
schema.index({ organizationId: 1, eventId: 1 });
schema.index({ eventId: 1, name: 1 }, { unique: true });
export const TicketModel = model('TicketCategory', schema);
