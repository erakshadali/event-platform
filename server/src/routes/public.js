import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import { Event } from '../models/Event.js';
import { Registration } from '../models/Registration.js';
import { Organization } from '../models/Organization.js';
import { HttpError, asyncHandler, makeRegistrationId } from '../utils/helpers.js';
import { registrationState, seatsRemaining } from '../utils/eventState.js';
import { validateAnswers } from '../utils/validateAnswers.js';
import { sendRegistrationEmail } from '../utils/mailer.js';

const router = Router();

const registerLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many registration attempts. Please wait a few minutes.' },
});

async function findPublicEvent(slug) {
  const event = await Event.findOne({ slug: String(slug).toLowerCase(), status: { $in: ['published', 'closed', 'cancelled'] } });
  if (!event) throw new HttpError(404, 'This event page does not exist or is not published.');
  const org = await Organization.findById(event.org);
  // Deactivated organizations are taken offline everywhere
  if (!org || !org.isActive) throw new HttpError(404, 'This event page does not exist or is not published.');
  return { event, org };
}

router.get(
  '/events/:slug',
  asyncHandler(async (req, res) => {
    const { event, org } = await findPublicEvent(req.params.slug);
    const seats = seatsRemaining(event);
    res.json({
      event: {
        title: event.title, slug: event.slug, description: event.description, category: event.category,
        date: event.date, startTime: event.startTime, endTime: event.endTime, mode: event.mode,
        venue: event.venue, onlineLink: event.mode === 'online' ? event.onlineLink : '',
        organizerName: event.organizerName, contactEmail: event.contactEmail, contactPhone: event.contactPhone,
        bannerUrl: event.bannerUrl, logoUrl: event.logoUrl || org.logoUrl, status: event.status,
        landing: event.landing,
        formFields: event.formFields,
        registrationStart: event.registrationStart, registrationEnd: event.registrationEnd,
      },
      tickets: seats.tickets,
      seatsRemaining: seats.total,
      registration: registrationState(event),
    });
  })
);

router.post(
  '/events/:slug/register',
  registerLimiter,
  asyncHandler(async (req, res) => {
    const { event } = await findPublicEvent(req.params.slug);

    const state = registrationState(event);
    if (!state.open) throw new HttpError(409, state.message);

    const ticket = mongoose.isValidObjectId(req.body.ticketId) ? event.tickets.id(req.body.ticketId) : null;
    if (!ticket) throw new HttpError(400, 'Please choose a ticket category.', { ticketId: 'Choose a ticket category.' });

    const { clean, errors } = validateAnswers(event.formFields, req.body.answers);
    if (Object.keys(errors).length) throw new HttpError(400, 'Please fix the highlighted fields.', errors);

    const email = clean.email;
    if (await Registration.exists({ event: event._id, email })) {
      throw new HttpError(409, 'This email is already registered for the event.', { email: 'Already registered.' });
    }

    // Reserve the seat atomically. The conditions are re-checked inside the update,
    // so two people racing for the last seat can never both succeed.
    const reserved = await Event.updateOne(
      {
        _id: event._id,
        status: 'published',
        totalRegistered: { $lt: event.maxRegistrations },
        tickets: { $elemMatch: { _id: ticket._id, registered: { $lt: ticket.quantity } } },
      },
      { $inc: { totalRegistered: 1, 'tickets.$[t].registered': 1 } },
      { arrayFilters: [{ 't._id': ticket._id }] }
    );
    if (reserved.modifiedCount !== 1) {
      throw new HttpError(409, `No seats left for "${ticket.name}". Please choose another category or check back later.`);
    }

    let registration;
    try {
      registration = await Registration.create({
        event: event._id,
        registrationId: makeRegistrationId(),
        ticketId: ticket._id,
        ticketName: ticket.name,
        name: clean.full_name,
        email,
        phone: clean.phone || '',
        answers: clean,
      });
    } catch (err) {
      // Give the seat back if saving failed (e.g. duplicate email from a simultaneous request)
      await Event.updateOne({ _id: event._id }, { $inc: { totalRegistered: -1, 'tickets.$[t].registered': -1 } }, { arrayFilters: [{ 't._id': ticket._id }] });
      if (err.code === 11000) throw new HttpError(409, 'This email is already registered for the event.', { email: 'Already registered.' });
      throw err;
    }

    // Do not make the visitor wait for (or fail on) the email
    sendRegistrationEmail({ to: email, name: registration.name, event, registration });

    res.status(201).json({
      registration: {
        registrationId: registration.registrationId,
        name: registration.name,
        email: registration.email,
        ticketName: registration.ticketName,
        eventTitle: event.title,
        eventSlug: event.slug,
        date: event.date,
        startTime: event.startTime,
        endTime: event.endTime,
        venue: event.mode === 'online' ? 'Online' : event.venue,
      },
    });
  })
);

/** Confirmation page lookup. The ID is random, so it works as a capability token. */
router.get(
  '/registrations/:registrationId',
  asyncHandler(async (req, res) => {
    const registration = await Registration.findOne({ registrationId: String(req.params.registrationId).toUpperCase() }).populate('event');
    if (!registration) throw new HttpError(404, 'Registration not found.');
    const e = registration.event;
    res.json({
      registration: {
        registrationId: registration.registrationId,
        name: registration.name,
        ticketName: registration.ticketName,
        eventTitle: e.title,
        eventSlug: e.slug,
        date: e.date,
        startTime: e.startTime,
        endTime: e.endTime,
        venue: e.mode === 'online' ? 'Online' : e.venue,
      },
    });
  })
);

export default router;
