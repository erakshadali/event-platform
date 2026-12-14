import { Link } from 'react-router-dom';
import { Alert, Badge, Empty, Spinner, Stat, formatDate, useFetch } from '../components/ui.jsx';

function EventCard({ event: e }) {
  const date = new Date(e.date);
  const filled = e.maxRegistrations ? Math.min(100, Math.round((e.totalRegistered / e.maxRegistrations) * 100)) : 0;
  return (
    <Link to={`/events/${e.id}`} className="card event-card">
      <span className="datebox">
        <strong>{date.getDate()}</strong>
        {date.toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}
      </span>
      <div>
        <h3>{e.title}</h3>
        <p className="muted">{e.startTime} <Badge status={e.status} /></p>
        <div className="seats" aria-hidden="true"><i style={{ width: `${filled}%` }} /></div>
        <small>{e.totalRegistered} of {e.maxRegistrations} seats filled</small>
      </div>
    </Link>
  );
}

function EventList({ title, events }) {
  return (
    <section>
      <h2>{title}</h2>
      {events.length === 0 && <Empty>No events here yet.</Empty>}
      <div className="grid events">
        {events.map((e) => <EventCard key={e.id} event={e} />)}
      </div>
    </section>
  );
}

export default function Dashboard() {
  const { data, error, loading } = useFetch('/events/dashboard');
  if (loading) return <Spinner />;
  if (error) return <Alert>{error}</Alert>;
  const { stats, upcoming, past, recentRegistrations } = data;

  return (
    <>
      <header className="bar">
        <h1>Dashboard</h1>
        <Link to="/events/new" className="button primary">+ Create event</Link>
      </header>
      <div className="grid">
        <Stat label="Total events" value={stats.totalEvents} />
        <Stat label="Active events" value={stats.activeEvents} />
        <Stat label="Total registrations" value={stats.totalRegistrations} />
      </div>
      <EventList title="Upcoming events" events={upcoming} />
      <EventList title="Past events" events={past} />
      <h2>Recent registrations</h2>
      {recentRegistrations.length === 0 ? (
        <Empty>Registrations will appear here after you publish an event.</Empty>
      ) : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Name</th><th>Email</th><th>Event</th><th>Ticket</th><th>Date</th></tr></thead>
            <tbody>
              {recentRegistrations.map((r) => (
                <tr key={r.id}><td>{r.name}</td><td>{r.email}</td><td>{r.eventTitle}</td><td>{r.ticketName}</td><td>{formatDate(r.createdAt)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
