import { useState } from 'react';
import { Link, NavLink, useNavigate, useParams } from 'react-router-dom';
import { api } from '../../api.js';
import EventBasicsForm from '../../components/EventBasicsForm.jsx';
import { Alert, Badge, Spinner, useFetch } from '../../components/ui.jsx';
import PageBuilder from './PageBuilder.jsx';
import FormBuilder from './FormBuilder.jsx';
import Tickets from './Tickets.jsx';
import Participants from './Participants.jsx';

const TABS = { participants: 'Participants', details: 'Details', page: 'Landing page', form: 'Form', tickets: 'Tickets' };
// Which status buttons make sense for each event status
const ACTIONS = { draft: ['publish', 'cancel'], published: ['close', 'unpublish', 'cancel'], closed: ['reopen', 'unpublish', 'cancel'], cancelled: [] };

export default function ManageEvent() {
  const { id, tab = 'participants' } = useParams();
  const navigate = useNavigate();
  const { data, error, loading } = useFetch(`/events/${id}`);
  const [saved, setSaved] = useState(null);
  const [actionError, setActionError] = useState('');

  if (loading) return <Spinner />;
  if (error) return <Alert>{error}</Alert>;
  const event = saved?._id === id ? saved : data.event;

  const save = async (method, path, body) => {
    const res = await api[method](`/events/${id}${path}`, body);
    setSaved(res.event);
    return res.event;
  };

  async function act(action) {
    if (action === 'cancel' && !window.confirm('Cancel this event? This cannot be undone.')) return;
    setActionError('');
    try {
      await save('post', '/status', { action });
    } catch (e) {
      setActionError(e.message);
    }
  }

  async function remove() {
    if (!window.confirm('Delete this event and all its registrations?')) return;
    try {
      await api.del(`/events/${id}`);
      navigate('/dashboard');
    } catch (e) {
      setActionError(e.message);
    }
  }

  const panels = {
    participants: <Participants event={event} />,
    details: <EventBasicsForm initial={event} submitLabel="Save details" onSave={(v) => save('put', '', v)} />,
    page: <PageBuilder event={event} onSave={(v) => save('put', '/landing', v)} />,
    form: <FormBuilder event={event} onSave={(fields) => save('put', '/form', { fields })} />,
    tickets: <Tickets event={event} onSave={(v) => save('put', '/tickets', v)} />,
  };

  return (
    <>
      <header className="bar">
        <div>
          <h1>{event.title} <Badge status={event.status} /></h1>
          {event.status === 'draft' ? (
            <span className="muted">Publish to get a live public link: /event/{event.slug}</span>
          ) : (
            <Link to={`/event/${event.slug}`} target="_blank">Open public page: /event/{event.slug}</Link>
          )}
        </div>
        <div className="actions">
          {ACTIONS[event.status].map((a) => (
            <button key={a} className={a === 'publish' ? 'primary' : ''} onClick={() => act(a)}>
              {a[0].toUpperCase() + a.slice(1)}
            </button>
          ))}
          <button className="danger" onClick={remove}>Delete</button>
        </div>
      </header>
      <Alert>{actionError}</Alert>
      <nav className="tabs">
        {Object.entries(TABS).map(([key, label]) => (
          <NavLink key={key} to={`/events/${id}/${key}`} className={key === tab ? 'on' : ''}>{label}</NavLink>
        ))}
      </nav>
      {panels[tab] || panels.participants}
    </>
  );
}
