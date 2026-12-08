import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { env } from './config/env.js';
import { Organization } from './models/Organization.js';

if (!env.mongoUri) throw new Error('MONGODB_URI is not set.');
if (!env.adminEmail || env.adminPassword.length < 8) throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD (8+ chars) in .env first.');

await mongoose.connect(env.mongoUri);
const email = env.adminEmail.toLowerCase();
const passwordHash = await bcrypt.hash(env.adminPassword, 12);

await Organization.findOneAndUpdate(
  { email },
  { name: 'Platform Admin', email, phone: '0000000000', passwordHash, role: 'admin', isActive: true },
  { upsert: true, setDefaultsOnInsert: true }
);
console.log(`Admin account ready: ${email}`);
await mongoose.disconnect();
