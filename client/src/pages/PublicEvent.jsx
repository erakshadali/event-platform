import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import LandingView from '../components/LandingView.jsx';
import { Alert, Field, Spinner, useFetch } from '../components/ui.jsx';

const INPUT_TYPES = { text: 'text', email: 'email', phone: 'tel', number: 'number', date: 'date' };

/** Renders one field of the organizer's form definition. */
function DynamicField({ field, value, error, onChange }) {
  const common = { required: field.required, value: value ?? '', onChange: (e) => onChange(e.target.value) };
  const label = `${field.label}${field.required ? ' *' : ''}`;

  if (field.type === 'radio' || field.type === 'checkbox') {
    const picked = [].concat(value || []);
    const toggle = (option) => {
      if (field.type === 'radio') return onChange(option);
      return onChange(picked.includes(option) ? picked.filter((o) => o !== option) : [...picked, option]);
    };
    return (
      <div className="field">
        <span>{label}</span>
        {field.options.map((o) => (
          <label key={o} className="check">
            <input
              type={field.type}
              name={field.key}
              checked={picked.includes(o)}
              onChange={() => toggle(o)}
              required={field.type === 'radio' && field.required}
            /> {o}
          </label>
        ))}
        {error && <small className="error">{error}</small>}
      </div>
    );
  }

  return (
    <Field label={label} error={error}>
      {field.type === 'textarea' ? (
        <textarea rows={3} {...common} minLength={field.minLength} maxLength={field.maxLength} />
      ) : field.type === 'dropdown' ? (
        <select {...common}>
          <option value="">Choose…</option>
          {field.options.map((o) => <option key={o}>{o}</option>)}
        </select>
      ) : (
        <input
          type={INPUT_TYPES[field.type]}
          {...common}
          placeholder={field.placeholder}
          minLength={field.minLength}
          maxLength={field.maxLength}
          min={field.min}
          max={field.max}
        />
      )}
    </Field>
  );
}

function RegisterForm({ slug, data }) {
  const navigate = useNavigate();
  const [answers, setAnswers] = useState({});
  const [ticketId, setTicketId] = useState('');
  const [state, setState] = useState({ busy: false, error: '', fields: {} });

  async function submit(e) {
    e.preventDefault();
    setState({ busy: true, error: '', fields: {} });
    try {
      const { registration } = await api.post(`/public/events/${slug}/register`, { ticketId, answers });
      navigate(`/registration/${registration.registrationId}`);
    } catch (err) {
      setState({ busy: false, error: err.message, fields: err.fields || {} });
    }
  }

  return (
    <form onSubmit={submit}>
      <div className="field">
        <span>Ticket category *</span>
        {data.tickets.map((t) => (
          <label key={t.id} className="check">
            <input type="radio" name="ticket" required disabled={t.remaining === 0} checked={ticketId === t.id} onChange={() => setTicketId(t.id)} />
            {' '}{t.name} ({t.remaining === 0 ? 'sold out' : `${t.remaining} seats left`}) <span className="muted">{t.description}</span>
          </label>
        ))}
        {state.fields.ticketId && <small className="error">{state.fields.ticketId}</small>}
      </div>
      {data.event.formFields.map((f) => (
        <DynamicField
          key={f.key}
          field={f}
          value={answers[f.key]}
          error={state.fields[f.key]}
          onChange={(v) => setAnswers((a) => ({ ...a, [f.key]: v }))}
        />
      ))}
      <Alert>{state.error}</Alert>
      <button className="primary" disabled={state.busy}>{state.busy ? 'Registering…' : 'Register'}</button>
    </form>
  );
}

export default function PublicEvent() {
  const { slug } = useParams();
  const { data, error, loading } = useFetch(`/public/events/${slug}`);
  if (loading) return <Spinner />;
  if (error) return <div className="center"><Alert>{error}</Alert></div>;

  return (
    <LandingView event={data.event}>
      <section id="register" className="card">
        <h2>Register</h2>
        {data.registration.open ? (
          <>
            <p className="muted">{data.seatsRemaining} seats remaining</p>
            <RegisterForm slug={slug} data={data} />
          </>
        ) : (
          <Alert type="info">{data.registration.message}</Alert>
        )}
      </section>
    </LandingView>
  );
}
