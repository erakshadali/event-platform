import { Router } from 'express';
import mongoose from 'mongoose';
import { Event } from '../models/Event.js';
import { Registration } from '../models/Registration.js';
import { requireAuth, requireOrg } from '../middleware/auth.js';
import { fileUrl, upload } from '../middleware/upload.js';
import {
  HttpError, asyncHandler, csvCell, escapeRegex, isHttpUrl, randomSuffix, slugify, str, EMAIL_RE,
} from '../utils/helpers.js';
import { defaultFormFields, defaultSections, sanitizeFormFields, sanitizeLanding } from '../utils/sanitize.js';
import { registrationState, seatsRemaining } from '../utils/eventState.js';

const router = Router();
router.use(requireAuth, requireOrg);

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const mediaUrl = (v) => (typeof v === 'string' && (v === '' || v.startsWith('/uploads/') || isHttpUrl(v)) ? v.slice(0, 500) : '');

/** Every event lookup is scoped to the logged-in organization: this is the access-control boundary. */
async function findOwnEvent(req) {
  if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(404, 'Event not found.');
  const event = await Event.findOne({ _id: req.params.id, org: req.org._id });
  if (!event) throw new HttpError(404, 'Event not found.');
  return event;
}

function parseBasics(body) {
  const errors = {};
  const date = new Date(body.date);
  const data = {
    title: str(body.title, 150),
    description: str(body.description, 5000),
    category: str(body.category, 60) || 'General',
    date,
    startTime: str(body.startTime, 5),
    endTime: str(body.endTime, 5),
    mode: body.mode === 'online' ? 'online' : 'offline',
    venue: str(body.venue, 300),
    onlineLink: str(body.onlineLink, 500),
    organizerName: str(body.organizerName, 120),
    contactEmail: str(body.contactEmail, 160).toLowerCase(),
    contactPhone: str(body.contactPhone, 30),
    bannerUrl: mediaUrl(body.bannerUrl),
    logoUrl: mediaUrl(body.logoUrl),
  };

  if (data.title.length < 3) errors.title = 'Event name must be at least 3 characters.';
  if (Number.isNaN(date.getTime())) errors.date = 'Choose a valid date.';
  if (!TIME_RE.test(data.startTime)) errors.startTime = 'Enter a valid start time.';
  if (!TIME_RE.test(data.endTime)) errors.endTime = 'Enter a valid end time.';
  else if (TIME_RE.test(data.startTime) && data.endTime <= data.startTime) errors.endTime = 'End time must be after the start time.';
  if (data.mode === 'offline' && !data.venue) errors.venue = 'Venue is required for offline events.';
  if (data.mode === 'online' && data.onlineLink && !isHttpUrl(data.onlineLink)) errors.onlineLink = 'Enter a valid link.';
  if (data.contactEmail && !EMAIL_RE.test(data.contactEmail)) errors.contactEmail = 'Enter a valid contact email.';

  if (Object.keys(errors).length) throw new HttpError(400, 'Please fix the highlighted fields.', errors);
  return data;
}

async function uniqueSlug(title) {
  const base = slugify(title);
  let slug = base;
  while (await Event.exists({ slug })) slug = `${base}-${randomSuffix(4)}`;
  return slug;
}

/* ---------- uploads ---------- */
router.post('/upload', upload.single('image'), (req, res) => {
  if (!req.file) throw new HttpError(400, 'Choose an image to upload.');
  res.status(201).json({ url: fileUrl(req.file) });
});

/* ---------- dashboard ---------- */
router.get(
  '/dashboard',
  asyncHandler(async (req, res) => {
    const events = await Event.find({ org: req.org._id }).sort({ date: 1 });
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const live = events.filter((e) => e.status !== 'cancelled');
    const summary = (e) => ({
      id: e._id, title: e.title, slug: e.slug, date: e.date, status: e.status,
      startTime: e.startTime, totalRegistered: e.totalRegistered, maxRegistrations: e.maxRegistrations, bannerUrl: e.bannerUrl,
    });

    const recent = await Registration.find({ event: { $in: events.map((e) => e._id) } })
      .sort({ createdAt: -1 })
      .limit(8)
      .populate('event', 'title');

    res.json({
      stats: {
        totalEvents: events.length,
        activeEvents: events.filter((e) => e.status === 'published').length,
        totalRegistrations: events.reduce((sum, e) => sum + e.totalRegistered, 0),
      },
      upcoming: live.filter((e) => e.date >= startOfToday).slice(0, 6).map(summary),
      past: live.filter((e) => e.date < startOfToday).reverse().slice(0, 6).map(summary),
      recentRegistrations: recent.map((r) => ({
        id: r._id, registrationId: r.registrationId, name: r.name, email: r.email,
        ticketName: r.ticketName, eventTitle: r.event?.title || '', createdAt: r.createdAt,
      })),
    });
  })
);

/* ---------- event CRUD ---------- */
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const filter = { org: req.org._id };
    if (['draft', 'published', 'closed', 'cancelled'].includes(req.query.status)) filter.status = req.query.status;
    const events = await Event.find(filter).sort({ createdAt: -1 });
    res.json({ events });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const basics = parseBasics(req.body);
    const event = await Event.create({
      ...basics,
      org: req.org._id,
      slug: await uniqueSlug(basics.title),
      organizerName: basics.organizerName || req.org.name,
      contactEmail: basics.contactEmail || req.org.email,
      logoUrl: basics.logoUrl || req.org.logoUrl,
      landing: { heading: basics.title, subheading: '', highlights: [], sections: defaultSections() },
      formFields: defaultFormFields(),
      tickets: [{ name: 'General', description: 'General admission', quantity: 100 }],
      maxRegistrations: 100,
    });
    event.landing.sections.find((s) => s.type === 'about').content = { text: basics.description };
    event.landing.sections.find((s) => s.type === 'venue').content = {
      text: basics.mode === 'online' ? basics.onlineLink : basics.venue, mapUrl: '',
    };
    event.landing.sections.find((s) => s.type === 'contact').content = {
      email: event.contactEmail, phone: event.contactPhone, text: '',
    };
    await event.save();
    res.status(201).json({ event });
  })
);

router.get('/:id', asyncHandler(async (req, res) => res.json({ event: await findOwnEvent(req) })));

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const event = await findOwnEvent(req);
    event.set(parseBasics(req.body));
    await event.save();
    res.json({ event });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const event = await findOwnEvent(req);
    await Registration.deleteMany({ event: event._id });
    await event.deleteOne();
    res.json({ message: 'Event deleted.' });
  })
);

/* ---------- landing page, form, tickets ---------- */
router.put(
  '/:id/landing',
  asyncHandler(async (req, res) => {
    const event = await findOwnEvent(req);
    event.landing = sanitizeLanding(req.body);
    event.bannerUrl = req.body.bannerUrl !== undefined ? mediaUrl(req.body.bannerUrl) : event.bannerUrl;
    await event.save();
    res.json({ event });
  })
);

router.put(
  '/:id/form',
  asyncHandler(async (req, res) => {
    const event = await findOwnEvent(req);
    event.formFields = sanitizeFormFields(req.body.fields);
    await event.save();
    res.json({ event });
  })
);

router.put(
  '/:id/tickets',
  asyncHandler(async (req, res) => {
    const event = await findOwnEvent(req);
    const incoming = Array.isArray(req.body.tickets) ? req.body.tickets.slice(0, 10) : [];
    if (incoming.length < 1) throw new HttpError(400, 'Add at least one ticket category.');

    const max = Math.floor(Number(req.body.maxRegistrations));
    if (!Number.isFinite(max) || max < 1 || max > 1_000_000) throw new HttpError(400, 'Maximum registrations must be at least 1.');
    if (max < event.totalRegistered) {
      throw new HttpError(400, `Maximum registrations cannot be below the ${event.totalRegistered} people already registered.`);
    }

    const start = req.body.registrationStart ? new Date(req.body.registrationStart) : undefined;
    const end = req.body.registrationEnd ? new Date(req.body.registrationEnd) : undefined;
    if ((start && Number.isNaN(start.getTime())) || (end && Number.isNaN(end.getTime()))) throw new HttpError(400, 'Invalid registration dates.');
    if (start && end && end <= start) throw new HttpError(400, 'Registration end must be after the start.');

    const existing = new Map(event.tickets.map((t) => [String(t._id), t]));
    const keptIds = new Set();
    const next = incoming.map((t, i) => {
      const name = str(t?.name, 80);
      const quantity = Math.floor(Number(t?.quantity));
      if (!name) throw new HttpError(400, `Ticket ${i + 1} needs a name.`);
      if (!Number.isFinite(quantity) || quantity < 1) throw new HttpError(400, `Ticket "${name}" needs a quantity of at least 1.`);
      const prev = t?._id && existing.get(String(t._id));
      if (prev) {
        keptIds.add(String(prev._id));
        if (quantity < prev.registered) throw new HttpError(400, `"${name}" already has ${prev.registered} registrations; quantity cannot be lower.`);
        return { _id: prev._id, name, description: str(t.description, 300), quantity, registered: prev.registered };
      }
      return { name, description: str(t?.description, 300), quantity, registered: 0 };
    });

    for (const [id, t] of existing) {
      if (!keptIds.has(id) && t.registered > 0) throw new HttpError(400, `Cannot remove "${t.name}": people have already registered with it.`);
    }

    event.tickets = next;
    event.maxRegistrations = max;
    event.registrationStart = start;
    event.registrationEnd = end;
    await event.save();
    res.json({ event });
  })
);

/* ---------- publish / unpublish / close / cancel ---------- */
const TRANSITIONS = {
  publish: { from: ['draft'], to: 'published' },
  unpublish: { from: ['published', 'closed'], to: 'draft' },
  close: { from: ['published'], to: 'closed' },
  reopen: { from: ['closed'], to: 'published' },
  cancel: { from: ['draft', 'published', 'closed'], to: 'cancelled' },
};

router.post(
  '/:id/status',
  asyncHandler(async (req, res) => {
    const event = await findOwnEvent(req);
    const rule = TRANSITIONS[req.body.action];
    if (!rule) throw new HttpError(400, 'Unknown action.');
    if (!rule.from.includes(event.status)) throw new HttpError(409, `You cannot ${req.body.action} an event that is ${event.status}.`);
    if (rule.to === 'published' && event.tickets.length < 1) throw new HttpError(400, 'Add a ticket category before publishing.');
    event.status = rule.to;
    await event.save();
    res.json({ event });
  })
);

/* ---------- stats and participants ---------- */
router.get(
  '/:id/stats',
  asyncHandler(async (req, res) => {
    const event = await findOwnEvent(req);
    const perDay = await Registration.aggregate([
      { $match: { event: event._id } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]);
    res.json({
      totalRegistrations: event.totalRegistered,
      maxRegistrations: event.maxRegistrations,
      seatsRemaining: seatsRemaining(event).total,
      registrationState: registrationState(event),
      perTicket: event.tickets.map((t) => ({ id: t._id, name: t.name, registered: t.registered, quantity: t.quantity })),
      overTime: perDay.map((d) => ({ date: d._id, count: d.count })),
    });
  })
);

function participantFilter(event, query) {
  const filter = { event: event._id };
  const search = str(query.search, 100);
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: rx }, { email: rx }, { phone: rx }, { registrationId: rx }];
  }
  if (mongoose.isValidObjectId(query.ticket)) filter.ticketId = query.ticket;
  const from = query.from ? new Date(query.from) : null;
  const to = query.to ? new Date(query.to) : null;
  if (from && !Number.isNaN(from.getTime())) filter.createdAt = { ...filter.createdAt, $gte: from };
  if (to && !Number.isNaN(to.getTime())) {
    to.setHours(23, 59, 59, 999);
    filter.createdAt = { ...filter.createdAt, $lte: to };
  }
  return filter;
}

router.get(
  '/:id/registrations',
  asyncHandler(async (req, res) => {
    const event = await findOwnEvent(req);
    const filter = participantFilter(event, req.query);
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
    const [registrations, total] = await Promise.all([
      Registration.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
      Registration.countDocuments(filter),
    ]);
    res.json({ registrations, total, page, pages: Math.max(Math.ceil(total / limit), 1) });
  })
);

router.get(
  '/:id/registrations/export',
  asyncHandler(async (req, res) => {
    const event = await findOwnEvent(req);
    const rows = await Registration.find(participantFilter(event, req.query)).sort({ createdAt: 1 });
    const fields = event.formFields;
    const header = ['Registration ID', 'Ticket', 'Registered at', ...fields.map((f) => f.label)];
    const lines = [header.map(csvCell).join(',')];
    for (const r of rows) {
      lines.push([r.registrationId, r.ticketName, r.createdAt.toISOString(), ...fields.map((f) => r.answers?.[f.key])].map(csvCell).join(','));
    }
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${event.slug}-participants.csv"`);
    res.send(`﻿${lines.join('\r\n')}`);
  })
);

router.get(
  '/:id/registrations/:regId',
  asyncHandler(async (req, res) => {
    const event = await findOwnEvent(req);
    if (!mongoose.isValidObjectId(req.params.regId)) throw new HttpError(404, 'Registration not found.');
    const registration = await Registration.findOne({ _id: req.params.regId, event: event._id });
    if (!registration) throw new HttpError(404, 'Registration not found.');
    res.json({ registration });
  })
);

export default router;
