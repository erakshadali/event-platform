import mongoose from 'mongoose';

const registrationSchema = new mongoose.Schema(
  {
    event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
    registrationId: { type: String, required: true, unique: true },
    ticketId: { type: mongoose.Schema.Types.ObjectId, required: true },
    ticketName: { type: String, required: true },
    // Denormalised so we can search and export without parsing `answers`
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, default: '' },
    answers: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

// One registration per email per event
registrationSchema.index({ event: 1, email: 1 }, { unique: true });
registrationSchema.index({ event: 1, createdAt: -1 });

export const Registration = mongoose.model('Registration', registrationSchema);
