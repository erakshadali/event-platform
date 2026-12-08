import { Link } from 'react-router-dom';
import { Alert, Badge, Empty, Spinner, Stat, formatDate, useFetch } from '../components/ui.jsx';

function EventList({ title, events }) {
  return (
    <section>
      <h2>{title}</h2>
      {events.length === 0 && <Empty>No events here yet.</Empty>}
      <div className="grid">
        {events.map((e) => (
          <Link key={e.id} to={`/events/${e.id}`} className="card">
            <h3>{e.title}</h3>
            <p className="muted">{formatDate(e.date)} · {e.startTime}</p>
            <Badge status={e.status} /> <span>{e.totalRegistered}/{e.maxRegistrations} registered</span>
          </Link>
        ))}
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
