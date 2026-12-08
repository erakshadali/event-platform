import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { Organization } from '../models/Organization.js';
import { HttpError, asyncHandler } from '../utils/helpers.js';

export const signToken = (org) =>
  jwt.sign({ sub: String(org._id), role: org.role }, env.jwtSecret, { expiresIn: '7d' });

/** Loads the logged-in organization from the Bearer token. Rejects deactivated accounts. */
export const requireAuth = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) throw new HttpError(401, 'Please log in to continue.');

  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch {
    throw new HttpError(401, 'Your session has expired. Please log in again.');
  }

  const org = await Organization.findById(payload.sub);
  if (!org) throw new HttpError(401, 'Account not found.');
  if (!org.isActive) throw new HttpError(403, 'This account has been deactivated.');

  req.org = org;
  next();
});

export const requireAdmin = (req, _res, next) =>
  req.org?.role === 'admin' ? next() : next(new HttpError(403, 'Admin access required.'));

/** Organizer-only routes: platform admins have their own panel. */
export const requireOrg = (req, _res, next) =>
  req.org?.role === 'org' ? next() : next(new HttpError(403, 'Organizer account required.'));
