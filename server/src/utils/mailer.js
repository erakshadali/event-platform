import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

let transporter;

function getTransporter() {
  if (transporter) return transporter;
  if (env.smtp.host) {
    transporter = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.port === 465,
      auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.pass } : undefined,
    });
  } else {
    // No SMTP configured: print the message instead of sending it (local dev / demo)
    transporter = nodemailer.createTransport({ jsonTransport: true });
  }
  return transporter;
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export async function sendRegistrationEmail({ to, name, event, registration }) {
  const when = new Date(event.date).toDateString();
  const where = event.mode === 'online' ? 'Online' : event.venue || 'To be announced';
  const text = [
    `Hi ${name},`,
    '',
    `You are registered for ${event.title}.`,
    `Registration ID: ${registration.registrationId}`,
    `Ticket: ${registration.ticketName}`,
    `Date: ${when}, ${event.startTime} - ${event.endTime}`,
    `Where: ${where}`,
    '',
    'Keep this ID handy; you may need it at check-in.',
  ].join('\n');

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:520px">
      <h2>You're registered 🎉</h2>
      <p>Hi ${esc(name)}, you are registered for <b>${esc(event.title)}</b>.</p>
      <table cellpadding="6">
        <tr><td>Registration ID</td><td><b>${esc(registration.registrationId)}</b></td></tr>
        <tr><td>Ticket</td><td>${esc(registration.ticketName)}</td></tr>
        <tr><td>Date</td><td>${esc(when)}, ${esc(event.startTime)} - ${esc(event.endTime)}</td></tr>
        <tr><td>Where</td><td>${esc(where)}</td></tr>
      </table>
    </div>`;

  try {
    const info = await getTransporter().sendMail({
      from: env.smtp.from,
      to,
      subject: `Registration confirmed: ${event.title}`,
      text,
      html,
    });
    if (!env.smtp.host) console.log(`[mail:dev] confirmation for ${to} (${registration.registrationId}) not sent, no SMTP configured`);
    return info;
  } catch (err) {
    // A failed email must never fail the registration itself
    console.error('[mail] failed to send confirmation:', err.message);
    return null;
  }
}
