import { useState } from 'react';
import { Alert, Field, ImageInput } from './ui.jsx';

const BLANK = {
  title: '', description: '', category: '', date: '', startTime: '', endTime: '', mode: 'offline', venue: '',
  onlineLink: '', organizerName: '', contactEmail: '', contactPhone: '', bannerUrl: '', logoUrl: '',
};

/** Used both to create an event and to edit its details. */
export default function EventBasicsForm({ initial, submitLabel, onSave }) {
  const [v, setV] = useState(() =>
    Object.fromEntries(Object.keys(BLANK).map((k) => [k, k === 'date' ? (initial?.date || '').slice(0, 10) : initial?.[k] ?? BLANK[k]]))
  );
  const [status, setStatus] = useState({ busy: false, error: '', ok: '', fields: {} });
  const set = (key) => (e) => setV({ ...v, [key]: e.target ? e.target.value : e });

  async function submit(e) {
    e.preventDefault();
    setStatus({ busy: true, error: '', ok: '', fields: {} });
    try {
      await onSave(v);
      setStatus({ busy: false, error: '', ok: 'Saved.', fields: {} });
    } catch (err) {
      setStatus({ busy: false, error: err.message, ok: '', fields: err.fields || {} });
    }
  }
  const f = status.fields;

  return (
    <form className="card" onSubmit={submit}>
      <Field label="Event name" error={f.title}><input value={v.title} onChange={set('title')} required minLength={3} /></Field>
      <Field label="Description"><textarea rows={4} value={v.description} onChange={set('description')} /></Field>
      <div className="cols">
        <Field label="Category"><input value={v.category} onChange={set('category')} placeholder="Tech, Cultural…" /></Field>
        <Field label="Date" error={f.date}><input type="date" value={v.date} onChange={set('date')} required /></Field>
        <Field label="Start time" error={f.startTime}><input type="time" value={v.startTime} onChange={set('startTime')} required /></Field>
        <Field label="End time" error={f.endTime}><input type="time" value={v.endTime} onChange={set('endTime')} required /></Field>
        <Field label="Mode">
          <select value={v.mode} onChange={set('mode')}><option value="offline">Offline</option><option value="online">Online</option></select>
        </Field>
        {v.mode === 'offline' ? (
          <Field label="Venue" error={f.venue}><input value={v.venue} onChange={set('venue')} required /></Field>
        ) : (
          <Field label="Meeting link" error={f.onlineLink}><input type="url" value={v.onlineLink} onChange={set('onlineLink')} /></Field>
        )}
        <Field label="Organizer name"><input value={v.organizerName} onChange={set('organizerName')} /></Field>
        <Field label="Contact email" error={f.contactEmail}><input type="email" value={v.contactEmail} onChange={set('contactEmail')} /></Field>
        <Field label="Contact phone"><input value={v.contactPhone} onChange={set('contactPhone')} /></Field>
      </div>
      <div className="cols">
        <ImageInput label="Event banner" value={v.bannerUrl} onChange={set('bannerUrl')} />
        <ImageInput label="Event logo" value={v.logoUrl} onChange={set('logoUrl')} />
      </div>
      <Alert>{status.error}</Alert>
      <Alert type="success">{status.ok}</Alert>
      <button className="primary" disabled={status.busy}>{status.busy ? 'Saving…' : submitLabel}</button>
    </form>
  );
}
