import mongoose from 'mongoose';

const organizationSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, required: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    logoUrl: { type: String, default: '' },
    description: { type: String, default: '', maxlength: 1000 },
    role: { type: String, enum: ['org', 'admin'], default: 'org' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

organizationSchema.methods.toSafeJSON = function toSafeJSON() {
  return {
    id: this._id,
    name: this.name,
    email: this.email,
    phone: this.phone,
    logoUrl: this.logoUrl,
    description: this.description,
    role: this.role,
    isActive: this.isActive,
    createdAt: this.createdAt,
  };
};

export const Organization = mongoose.model('Organization', organizationSchema);
