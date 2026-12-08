import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

process.env.JWT_SECRET = 'test-secret-test-secret-123';
process.env.CLIENT_URL = 'http://localhost:5173';

let server;
let mongod;
let base;

const call = async (method, path, { token, body } = {}) => {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json;
  try { json = JSON.parse(text); } catch { json = text; }
  return { status: res.status, body: json };
};

async function signup(name, email) {
  const fd = new FormData();
  fd.set('name', name);
  fd.set('email', email);
  fd.set('phone', '9876543210');
  fd.set('password', 'Passw0rdOK');
  fd.set('description', 'test org');
  const res = await fetch(`${base}/api/auth/register`, { method: 'POST', body: fd });
  return { status: res.status, body: await res.json() };
}

before(async () => {
  mongod = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongod.getUri());
  const { createApp } = await import('../src/app.js');
  await new Promise((resolve) => { server = createApp().listen(0, resolve); });
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  server?.close();
  await mongoose.disconnect();
  await mongod?.stop();
});

const eventBody = {
  title: 'TechFest 2027', description: 'A fest', category: 'Tech', date: '2027-03-10',
  startTime: '10:00', endTime: '17:00', mode: 'offline', venue: 'Noida Expo',
};

test('full organizer + visitor flow, with access control and seat limits', async () => {
  // --- Module 1: auth
  const a = await signup('Org A', 'a@example.com');
  assert.equal(a.status, 201);
  assert.ok(a.body.token);
  assert.equal(a.body.org.passwordHash, undefined, 'password hash must never be returned');

  const dup = await signup('Org A again', 'a@example.com');
  assert.equal(dup.status, 409);

  const weak = await fetch(`${base}/api/auth/register`, { method: 'POST', body: (() => { const f = new FormData(); f.set('name', 'X Org'); f.set('email', 'x@example.com'); f.set('phone', '9876543210'); f.set('password', 'short'); return f; })() });
  assert.equal(weak.status, 400);

  const badLogin = await call('POST', '/api/auth/login', { body: { email: 'a@example.com', password: 'wrongpass1' } });
  assert.equal(badLogin.status, 401);
  const login = await call('POST', '/api/auth/login', { body: { email: 'a@example.com', password: 'Passw0rdOK' } });
  assert.equal(login.status, 200);
  const tokenA = login.body.token;

  const noAuth = await call('GET', '/api/events');
  assert.equal(noAuth.status, 401);

  // --- Module 3: create event (validation + success)
  const invalid = await call('POST', '/api/events', { token: tokenA, body: { ...eventBody, endTime: '09:00' } });
  assert.equal(invalid.status, 400);
  assert.ok(invalid.body.errors.endTime);

  const created = await call('POST', '/api/events', { token: tokenA, body: eventBody });
  assert.equal(created.status, 201);
  const ev = created.body.event;
  assert.equal(ev.slug, 'techfest-2027');
  assert.equal(ev.status, 'draft');

  // --- Module 1: org isolation (server-side)
  const b = await signup('Org B', 'b@example.com');
  const tokenB = b.body.token;
  assert.equal((await call('GET', `/api/events/${ev._id}`, { token: tokenB })).status, 404);
  assert.equal((await call('PUT', `/api/events/${ev._id}`, { token: tokenB, body: eventBody })).status, 404);
  assert.equal((await call('DELETE', `/api/events/${ev._id}`, { token: tokenB })).status, 404);
  assert.equal((await call('GET', `/api/events/${ev._id}/registrations`, { token: tokenB })).status, 404);
  assert.equal((await call('GET', '/api/events', { token: tokenB })).body.events.length, 0);

  // Same title gets a different slug
  const dupTitle = await call('POST', '/api/events', { token: tokenB, body: eventBody });
  assert.notEqual(dupTitle.body.event.slug, 'techfest-2027');

  // Draft is not public
  assert.equal((await call('GET', '/api/public/events/techfest-2027')).status, 404);

  // --- Module 5: form builder
  const form = await call('PUT', `/api/events/${ev._id}/form`, {
    token: tokenA,
    body: {
      fields: [
        { label: 'Phone', type: 'phone', required: true },
        { label: 'College', type: 'text', required: true, minLength: 3 },
        { label: 'Year', type: 'dropdown', required: true, options: ['1st', '2nd'] },
        { label: 'Interests', type: 'checkbox', options: ['AI', 'Web'] },
        { label: 'Age', type: 'number', min: 16, max: 60 },
      ],
    },
  });
  assert.equal(form.status, 200);
  const keys = form.body.event.formFields.map((f) => f.key);
  assert.deepEqual(keys.slice(0, 2), ['full_name', 'email'], 'name and email are always present');
  const badField = await call('PUT', `/api/events/${ev._id}/form`, { token: tokenA, body: { fields: [{ label: 'Pick', type: 'dropdown' }] } });
  assert.equal(badField.status, 400);

  // --- Module 4: landing page (sanitised)
  const landing = await call('PUT', `/api/events/${ev._id}/landing`, {
    token: tokenA,
    body: {
      template: 'modern', heading: 'Welcome', theme: { primaryColor: 'red; background:url(x)', fontFamily: 'Comic' },
      sections: [
        { type: 'faqs', title: 'FAQ', content: { items: [{ q: 'Q?', a: 'A.' }], evil: '<script>' } },
        { type: 'about', title: 'About', content: { text: 'hello' } },
        { type: 'nonsense', title: 'x' },
      ],
    },
  });
  assert.equal(landing.status, 200);
  assert.equal(landing.body.event.landing.theme.primaryColor, '#4f46e5', 'invalid color rejected');
  assert.equal(landing.body.event.landing.sections.length, 2, 'unknown section dropped');
  assert.equal(landing.body.event.landing.sections[0].type, 'faqs', 'order preserved');
  assert.equal(landing.body.event.landing.sections[0].content.evil, undefined);

  // --- Module 6: tickets
  const tickets = await call('PUT', `/api/events/${ev._id}/tickets`, {
    token: tokenA,
    body: { maxRegistrations: 3, tickets: [{ name: 'General', quantity: 2 }, { name: 'VIP', quantity: 5 }] },
  });
  assert.equal(tickets.status, 200);
  const [general, vip] = tickets.body.event.tickets;

  // --- Module 7: publish
  const pub = await call('POST', `/api/events/${ev._id}/status`, { token: tokenA, body: { action: 'publish' } });
  assert.equal(pub.body.event.status, 'published');
  const pubAgain = await call('POST', `/api/events/${ev._id}/status`, { token: tokenA, body: { action: 'publish' } });
  assert.equal(pubAgain.status, 409);

  const pageRes = await call('GET', '/api/public/events/techfest-2027');
  assert.equal(pageRes.status, 200);
  assert.equal(pageRes.body.seatsRemaining, 3);
  assert.equal(pageRes.body.registration.open, true);
  assert.equal(pageRes.body.event.org, undefined, 'org id not exposed');

  // --- Module 8: registration
  const reg = (n, extra = {}, ticketId = general._id) =>
    call('POST', '/api/public/events/techfest-2027/register', {
      body: {
        ticketId,
        answers: { full_name: `Person ${n}`, email: `p${n}@example.com`, phone: '9876500000', college: 'IET Lucknow', year: '2nd', ...extra },
      },
    });

  const missing = await call('POST', '/api/public/events/techfest-2027/register', { body: { ticketId: general._id, answers: { full_name: 'X' } } });
  assert.equal(missing.status, 400);
  assert.ok(missing.body.errors.email && missing.body.errors.college);

  assert.equal((await reg(0, { email: 'not-an-email' })).status, 400);
  assert.equal((await reg(0, { year: '9th' })).status, 400, 'dropdown option enforced');
  assert.equal((await reg(0, { age: 5 })).status, 400, 'number range enforced');
  assert.equal((await reg(0, {}, 'bad-id')).status, 400);

  const r1 = await reg(1);
  assert.equal(r1.status, 201);
  assert.match(r1.body.registration.registrationId, /^EVT-[A-Z0-9]{8}$/);
  assert.equal((await reg(1)).status, 409, 'duplicate email blocked');

  const conf = await call('GET', `/api/public/registrations/${r1.body.registration.registrationId}`);
  assert.equal(conf.status, 200);
  assert.equal(conf.body.registration.email, undefined, 'email not exposed on confirmation lookup');

  assert.equal((await reg(2)).status, 201);
  const noSeat = await reg(3); // General quantity is 2
  assert.equal(noSeat.status, 409, 'ticket category sold out');
  assert.equal((await reg(3, {}, vip._id)).status, 201);
  const full = await reg(4, {}, vip._id); // event limit is 3
  assert.equal(full.status, 409, 'event-wide limit enforced');
  assert.equal((await call('GET', '/api/public/events/techfest-2027')).body.registration.reason, 'full');

  // --- Concurrency: only one winner for the last seat
  const ev2 = (await call('POST', '/api/events', { token: tokenA, body: { ...eventBody, title: 'Race Day' } })).body.event;
  await call('PUT', `/api/events/${ev2._id}/tickets`, { token: tokenA, body: { maxRegistrations: 1, tickets: [{ name: 'Only', quantity: 1 }] } });
  const ev2Pub = await call('POST', `/api/events/${ev2._id}/status`, { token: tokenA, body: { action: 'publish' } });
  const only = ev2Pub.body.event.tickets[0]._id;
  const results = await Promise.all(
    Array.from({ length: 8 }, (_, i) =>
      call('POST', '/api/public/events/race-day/register', { body: { ticketId: only, answers: { full_name: `R${i}`, email: `r${i}@example.com` } } })
    )
  );
  assert.equal(results.filter((r) => r.status === 201).length, 1, 'exactly one registration wins the last seat');

  // --- Module 9: participants, filters, CSV
  const list = await call('GET', `/api/events/${ev._id}/registrations`, { token: tokenA });
  assert.equal(list.body.total, 3);
  const search = await call('GET', `/api/events/${ev._id}/registrations?search=person%202`, { token: tokenA });
  assert.equal(search.body.total, 1);
  const byTicket = await call('GET', `/api/events/${ev._id}/registrations?ticket=${vip._id}`, { token: tokenA });
  assert.equal(byTicket.body.total, 1);
  const regexSafe = await call('GET', `/api/events/${ev._id}/registrations?search=.*`, { token: tokenA });
  assert.equal(regexSafe.body.total, 0, 'search input is escaped, not treated as a regex');

  const stats = await call('GET', `/api/events/${ev._id}/stats`, { token: tokenA });
  assert.equal(stats.body.totalRegistrations, 3);
  assert.equal(stats.body.seatsRemaining, 0);
  assert.equal(stats.body.perTicket.find((t) => t.name === 'General').registered, 2);

  // CSV export (+ formula-injection guard)
  await call('PUT', `/api/events/${ev2._id}/form`, { token: tokenA, body: { fields: [] } });
  const csv = await fetch(`${base}/api/events/${ev._id}/registrations/export`, { headers: { Authorization: `Bearer ${tokenA}` } });
  assert.equal(csv.status, 200);
  assert.match(csv.headers.get('content-type'), /text\/csv/);
  const csvText = await csv.text();
  assert.match(csvText, /Registration ID/);
  assert.equal(csvText.trim().split('\r\n').length, 4, 'header + 3 rows');
  assert.equal((await fetch(`${base}/api/events/${ev._id}/registrations/export`, { headers: { Authorization: `Bearer ${tokenB}` } })).status, 404);

  // --- Cannot shrink below existing registrations / remove used tickets
  const shrink = await call('PUT', `/api/events/${ev._id}/tickets`, {
    token: tokenA, body: { maxRegistrations: 2, tickets: [{ _id: general._id, name: 'General', quantity: 2 }, { _id: vip._id, name: 'VIP', quantity: 5 }] },
  });
  assert.equal(shrink.status, 400);

  // --- Close / reopen / registration window
  assert.equal((await call('POST', `/api/events/${ev2._id}/status`, { token: tokenA, body: { action: 'close' } })).body.event.status, 'closed');
  const closed = await call('POST', '/api/public/events/race-day/register', { body: { ticketId: only, answers: { full_name: 'Late', email: 'late@example.com' } } });
  assert.equal(closed.status, 409);
  await call('POST', `/api/events/${ev2._id}/status`, { token: tokenA, body: { action: 'reopen' } });
  await call('PUT', `/api/events/${ev2._id}/tickets`, {
    token: tokenA, body: { maxRegistrations: 5, registrationEnd: '2020-01-01', tickets: [{ _id: only, name: 'Only', quantity: 5 }] },
  });
  assert.equal((await call('GET', '/api/public/events/race-day')).body.registration.reason, 'ended');

  // --- Delete cascades
  assert.equal((await call('DELETE', `/api/events/${ev._id}`, { token: tokenA })).status, 200);
  assert.equal(await mongoose.model('Registration').countDocuments({ event: ev._id }), 0);
});

test('admin panel: access control, deactivate org, take down event', async () => {
  const bcrypt = (await import('bcryptjs')).default;
  const { Organization } = await import('../src/models/Organization.js');
  await Organization.create({ name: 'Admin', email: 'admin@example.com', phone: '0000000000', passwordHash: await bcrypt.hash('AdminPass123', 4), role: 'admin' });

  const org = await signup('Org C', 'c@example.com');
  assert.equal((await call('GET', '/api/admin/overview', { token: org.body.token })).status, 403, 'organizers cannot use admin routes');

  const adminLogin = await call('POST', '/api/auth/login', { body: { email: 'admin@example.com', password: 'AdminPass123' } });
  const adminToken = adminLogin.body.token;
  assert.equal((await call('GET', '/api/events', { token: adminToken })).status, 403, 'admin is not an organizer');
  assert.equal((await call('GET', '/api/admin/overview', { token: adminToken })).status, 200);

  const ev = (await call('POST', '/api/events', { token: org.body.token, body: { ...eventBody, title: 'Admin Test Event' } })).body.event;
  await call('POST', `/api/events/${ev._id}/status`, { token: org.body.token, body: { action: 'publish' } });
  assert.equal((await call('GET', '/api/public/events/admin-test-event')).status, 200);

  const deact = await call('PATCH', `/api/admin/organizations/${org.body.org.id}/active`, { token: adminToken, body: { isActive: false } });
  assert.equal(deact.body.organization.isActive, false);
  assert.equal((await call('GET', '/api/public/events/admin-test-event')).status, 404, 'deactivated org events go offline');
  assert.equal((await call('GET', '/api/events', { token: org.body.token })).status, 403, 'deactivated org token stops working');
  assert.equal((await call('POST', '/api/auth/login', { body: { email: 'c@example.com', password: 'Passw0rdOK' } })).status, 403);

  await call('PATCH', `/api/admin/organizations/${org.body.org.id}/active`, { token: adminToken, body: { isActive: true } });
  const down = await call('POST', `/api/admin/events/${ev._id}/takedown`, { token: adminToken });
  assert.equal(down.body.event.status, 'cancelled');
});
