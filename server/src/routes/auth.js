import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { Organization } from '../models/Organization.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { fileUrl, upload } from '../middleware/upload.js';
import { EMAIL_RE, HttpError, PHONE_RE, asyncHandler, str } from '../utils/helpers.js';

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many attempts. Please try again in a few minutes.' },
});

router.post(
  '/register',
  authLimiter,
  upload.single('logo'),
  asyncHandler(async (req, res) => {
    const name = str(req.body.name, 120);
    const email = str(req.body.email, 160).toLowerCase();
    const phone = str(req.body.phone, 20);
    const description = str(req.body.description, 1000);
    const password = typeof req.body.password === 'string' ? req.body.password : '';

    const errors = {};
    if (name.length < 2) errors.name = 'Organization name is required.';
    if (!EMAIL_RE.test(email)) errors.email = 'Enter a valid email address.';
    if (!PHONE_RE.test(phone)) errors.phone = 'Enter a valid phone number.';
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password) || password.length > 72) {
      errors.password = 'Password must be 8-72 characters with at least one letter and one number.';
    }
    if (Object.keys(errors).length) throw new HttpError(400, 'Please fix the highlighted fields.', errors);

    if (await Organization.exists({ email })) {
      throw new HttpError(409, 'An account with this email already exists.', { email: 'Email already registered.' });
    }

    const org = await Organization.create({
      name,
      email,
      phone,
      description,
      logoUrl: fileUrl(req.file),
      passwordHash: await bcrypt.hash(password, 12),
    });

    res.status(201).json({ token: signToken(org), org: org.toSafeJSON() });
  })
);

router.post(
  '/login',
  authLimiter,
  asyncHandler(async (req, res) => {
    const email = str(req.body.email, 160).toLowerCase();
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    if (!email || !password) throw new HttpError(400, 'Email and password are required.');

    const org = await Organization.findOne({ email }).select('+passwordHash');
    // Same message for unknown email and wrong password so accounts cannot be enumerated
    const ok = org && (await bcrypt.compare(password, org.passwordHash));
    if (!ok) throw new HttpError(401, 'Incorrect email or password.');
    if (!org.isActive) throw new HttpError(403, 'This account has been deactivated. Contact the platform admin.');

    res.json({ token: signToken(org), org: org.toSafeJSON() });
  })
);

router.get('/me', requireAuth, (req, res) => res.json({ org: req.org.toSafeJSON() }));

export default router;
