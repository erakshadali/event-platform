import { useState } from 'react';
import SaveBar from '../../components/SaveBar.jsx';
import useSave from '../../components/useSave.js';
import { Field } from '../../components/ui.jsx';

// <input type="datetime-local"> works in local time; the API stores UTC
const toLocal = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
const toIso = (local) => (local ? new Date(local).toISOString() : '');
const withRows = (tickets) => tickets.map((t) => ({ ...t, row: t._id }));

export default function Tickets({ event, onSave }) {
  const [tickets, setTickets] = useState(() => withRows(event.tickets));
  const [max, setMax] = useState(event.maxRegistrations);
  const [start, setStart] = useState(toLocal(event.registrationStart));
  const [end, setEnd] = useState(toLocal(event.registrationEnd));
  const state = useSave(async () => {
    const saved = await onSave({
      tickets: tickets.map(({ row, ...t }) => t),
      maxRegistrations: max,
      registrationStart: toIso(start),
      registrationEnd: toIso(end),
    });
    setTickets(withRows(saved.tickets));
  });
  const update = (i, patch) => setTickets(tickets.map((t, n) => (n === i ? { ...t, ...patch } : t)));
  const add = () => setTickets([...tickets, { row: crypto.randomUUID(), name: '', quantity: 50, description: '' }]);

  return (
    <div className="card">
      <div className="cols">
        <Field label="Maximum registrations (whole event)">
          <input type="number" min="1" value={max} onChange={(e) => setMax(e.target.value)} />
        </Field>
        <Field label="Registration opens"><input type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} /></Field>
        <Field label="Registration closes"><input type="datetime-local" value={end} onChange={(e) => setEnd(e.target.value)} /></Field>
      </div>
      {tickets.map((t, i) => (
        <fieldset key={t.row}>
          <div className="cols">
            <Field label="Category name"><input value={t.name} onChange={(e) => update(i, { name: e.target.value })} /></Field>
            <Field label="Quantity"><input type="number" min="1" value={t.quantity} onChange={(e) => update(i, { quantity: e.target.value })} /></Field>
            <Field label="Description"><input value={t.description || ''} onChange={(e) => update(i, { description: e.target.value })} /></Field>
          </div>
          <span className="muted">{t.registered || 0} registered </span>
          {!t.registered && tickets.length > 1 && (
            <button type="button" className="link" onClick={() => setTickets(tickets.filter((_, n) => n !== i))}>Remove</button>
          )}
        </fieldset>
      ))}
      <div className="actions"><button type="button" onClick={add}>+ Add category</button></div>
      <SaveBar state={state} label="Save tickets" />
    </div>
  );
}
