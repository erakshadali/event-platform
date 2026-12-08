import mongoose from 'mongoose';

export const SECTION_TYPES = ['about', 'schedule', 'speakers', 'sponsors', 'venue', 'faqs', 'contact'];
export const FIELD_TYPES = ['text', 'textarea', 'email', 'phone', 'number', 'dropdown', 'radio', 'checkbox', 'date'];
export const EVENT_STATUS = ['draft', 'published', 'closed', 'cancelled'];

const sectionSchema = new mongoose.Schema(
  {
    type: { type: String, enum: SECTION_TYPES, required: true },
    title: { type: String, default: '', maxlength: 120 },
    enabled: { type: Boolean, default: true },
    // Shape depends on `type`; the shape is whitelisted in utils/sanitize.js
    content: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { _id: true }
);

const formFieldSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, maxlength: 60 },
    label: { type: String, required: true, maxlength: 120 },
    type: { type: String, enum: FIELD_TYPES, required: true },
    required: { type: Boolean, default: false },
    locked: { type: Boolean, default: false }, // full_name and email cannot be removed
    placeholder: { type: String, default: '', maxlength: 120 },
    options: { type: [String], default: [] },
    minLength: Number,
    maxLength: Number,
    min: Number,
    max: Number,
  },
  { _id: false }
);

const ticketSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, default: '', maxlength: 300 },
    quantity: { type: Number, required: true, min: 1 },
    registered: { type: Number, default: 0, min: 0 },
  },
  { _id: true }
);

const eventSchema = new mongoose.Schema(
  {
    org: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 150 },
    slug: { type: String, required: true, unique: true, lowercase: true },
    description: { type: String, default: '', maxlength: 5000 },
    category: { type: String, default: 'General', maxlength: 60 },
    date: { type: Date, required: true },
    startTime: { type: String, required: true }, // "HH:mm"
    endTime: { type: String, required: true },
    mode: { type: String, enum: ['online', 'offline'], default: 'offline' },
    venue: { type: String, default: '', maxlength: 300 },
    onlineLink: { type: String, default: '', maxlength: 500 },
    organizerName: { type: String, default: '', maxlength: 120 },
    contactEmail: { type: String, default: '', maxlength: 160 },
    contactPhone: { type: String, default: '', maxlength: 30 },
    bannerUrl: { type: String, default: '' },
    logoUrl: { type: String, default: '' },
    status: { type: String, enum: EVENT_STATUS, default: 'draft', index: true },

    landing: {
      template: { type: String, enum: ['classic', 'modern'], default: 'classic' },
      heading: { type: String, default: '', maxlength: 150 },
      subheading: { type: String, default: '', maxlength: 300 },
      highlights: { type: [String], default: [] },
      theme: {
        primaryColor: { type: String, default: '#4f46e5' },
        backgroundColor: { type: String, default: '#ffffff' },
        fontFamily: { type: String, default: 'Inter, system-ui, sans-serif' },
      },
      sections: { type: [sectionSchema], default: [] },
    },

    formFields: { type: [formFieldSchema], default: [] },
    tickets: { type: [ticketSchema], default: [] },
    maxRegistrations: { type: Number, default: 100, min: 1 },
    totalRegistered: { type: Number, default: 0, min: 0 },
    registrationStart: { type: Date },
    registrationEnd: { type: Date },
  },
  { timestamps: true }
);

eventSchema.index({ org: 1, createdAt: -1 });

export const Event = mongoose.model('Event', eventSchema);
