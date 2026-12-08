import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { env } from './config/env.js';
import { UPLOAD_DIR } from './middleware/upload.js';
import { errorHandler, notFound } from './middleware/error.js';
import authRoutes from './routes/auth.js';
import eventRoutes from './routes/events.js';
import publicRoutes from './routes/public.js';
import adminRoutes from './routes/admin.js';

// The built React app. It exists in production, so one service serves both app and API.
const CLIENT_DIST = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');

export function createApp() {
  const app = express();
  app.set('trust proxy', 1); // behind Render/Vercel proxies, so rate limits see the real IP

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      // Organizers may use https image links on their pages
      contentSecurityPolicy: { directives: { 'img-src': ["'self'", 'data:', 'https:'] } },
    })
  );
  app.use(cors({ origin: env.clientUrl.split(',').map((s) => s.trim()), credentials: false }));
  app.use(express.json({ limit: '200kb' }));

  app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '7d', fallthrough: false }));

  app.get('/api/health', (_req, res) => res.json({ ok: true }));
  app.use('/api/auth', authRoutes);
  app.use('/api/events', eventRoutes);
  app.use('/api/public', publicRoutes);
  app.use('/api/admin', adminRoutes);

  if (fs.existsSync(CLIENT_DIST)) {
    app.use(express.static(CLIENT_DIST));
    // Any other page URL is handled by React Router in the browser
    app.get(/^(?!\/(api|uploads)\b).*/,(_req, res) => res.sendFile(path.join(CLIENT_DIST, 'index.html')));
  }

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
