/** Single source of truth for "can people register right now?" */
export function registrationState(event, now = new Date()) {
  if (event.status === 'cancelled') return { open: false, reason: 'cancelled', message: 'This event has been cancelled.' };
  if (event.status === 'closed') return { open: false, reason: 'closed', message: 'Registrations are closed.' };
  if (event.status !== 'published') return { open: false, reason: 'unpublished', message: 'This event is not open for registration.' };
  if (event.registrationStart && now < event.registrationStart) {
    return { open: false, reason: 'not_started', message: `Registrations open on ${event.registrationStart.toDateString()}.` };
  }
  if (event.registrationEnd && now > event.registrationEnd) {
    return { open: false, reason: 'ended', message: 'The registration period has ended.' };
  }
  if (event.totalRegistered >= event.maxRegistrations) {
    return { open: false, reason: 'full', message: 'This event is fully booked.' };
  }
  return { open: true, reason: null, message: '' };
}

export function seatsRemaining(event) {
  const total = Math.max(event.maxRegistrations - event.totalRegistered, 0);
  const tickets = event.tickets.map((t) => ({
    id: t._id,
    name: t.name,
    description: t.description,
    quantity: t.quantity,
    // A ticket can never offer more seats than the event-wide limit has left
    remaining: Math.max(Math.min(t.quantity - t.registered, total), 0),
  }));
  return { total, tickets };
}
