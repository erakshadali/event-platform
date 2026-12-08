import { Router } from 'express';
import mongoose from 'mongoose';
import { Organization } from '../models/Organization.js';
import { Event } from '../models/Event.js';
import { Registration } from '../models/Registration.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { HttpError, asyncHandler } from '../utils/helpers.js';

const router = Router();
router.use(requireAuth, requireAdmin);

router.get(
  '/overview',
  asyncHandler(async (_req, res) => {
    const [organizations, events, registrations] = await Promise.all([
      Organization.countDocuments({ role: 'org' }),
      Event.countDocuments(),
      Registration.countDocuments(),
    ]);
    res.json({ organizations, events, registrations });
  })
);

router.get(
  '/organizations',
  asyncHandler(async (_req, res) => {
    const orgs = await Organization.find({ role: 'org' }).sort({ createdAt: -1 });
    const counts = await Event.aggregate([{ $group: { _id: '$org', events: { $sum: 1 }, registrations: { $sum: '$totalRegistered' } } }]);
    const byOrg = new Map(counts.map((c) => [String(c._id), c]));
    res.json({
      organizations: orgs.map((o) => ({
        ...o.toSafeJSON(),
        events: byOrg.get(String(o._id))?.events || 0,
        registrations: byOrg.get(String(o._id))?.registrations || 0,
      })),
    });
  })
);

router.patch(
  '/organizations/:id/active',
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(404, 'Organization not found.');
    const org = await Organization.findOne({ _id: req.params.id, role: 'org' });
    if (!org) throw new HttpError(404, 'Organization not found.');
    org.isActive = Boolean(req.body.isActive);
    await org.save();
    res.json({ organization: org.toSafeJSON() });
  })
);

router.get(
  '/events',
  asyncHandler(async (_req, res) => {
    const events = await Event.find().sort({ createdAt: -1 }).limit(200).populate('org', 'name email');
    res.json({ events });
  })
);

router.post(
  '/events/:id/takedown',
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(404, 'Event not found.');
    const event = await Event.findById(req.params.id);
    if (!event) throw new HttpError(404, 'Event not found.');
    event.status = 'cancelled';
    await event.save();
    res.json({ event });
  })
);

export default router;
