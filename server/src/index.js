import mongoose from 'mongoose';
import { assertEnv, env } from './config/env.js';
import { createApp } from './app.js';

assertEnv();
if (!env.mongoUri) throw new Error('MONGODB_URI is not set. Copy .env.example to .env and fill it in.');

await mongoose.connect(env.mongoUri);
console.log('MongoDB connected');

createApp().listen(env.port, () => console.log(`API listening on http://localhost:${env.port}`));
