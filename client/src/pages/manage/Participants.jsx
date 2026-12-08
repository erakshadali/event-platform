import { useEffect, useState } from 'react';
import { downloadFile } from '../../api.js';
import { Alert, Empty, Spinner, Stat, formatDate, useFetch } from '../../components/ui.jsx';

function PerDayChart({ days }) {
  const max = Math.max(...days.map((d) => d.count));
  return (
    <div className="card">
      <h3>Registrations per day</h3>
      <div className="chart">
        {days.map((d) => (
          <div key={d.date} title={`${d.date}: ${d.count}`}>
            <span>{d.count}</span>
            <i style={{ height: `${(d.count / max) * 80}px` }} />
            <small>{d.date.slice(5)}</small>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Participants({ event }) {
  const [filters, setFilters] = useState({ search: '', ticket: '', from: '', to: '' });
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState('');

  // Wait until typing pauses before asking the server
  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(new URLSearchParams(Object.entries(filters).filter(([, v]) => v)).toString());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [filters]);

  const stats = useFetch(`/events/${event._id}/stats`);
  const list = useFetch(`/events/${event._id}/registrations?${query}&page=${page}`);
  const set = (key) => (e) => setFilters({ ...filters, [key]: e.target.value });
  const exportCsv = () =>
    downloadFile(`/events/${event._id}/registrations/export?${query}`, `${event.slug}-participants.csv`).catch((e) => setError(e.message));

  return (
    <>
      {stats.data && (
        <>
          <div className="grid">
            <Stat label="Registrations" value={stats.data.totalRegistrations} />
            <Stat label="Seats remaining" value={stats.data.seatsRemaining} />
            {stats.data.perTicket.map((t) => <Stat key={t.id} label={`${t.name} (of ${t.quantity})`} value={t.registered} />)}
          </div>
          {stats.data.overTime.length > 0 && <PerDayChart days={stats.data.overTime} />}
        </>
      )}
      <div className="card cols">
        <input placeholder="Search name, email or phone" value={filters.search} onChange={set('search')} />
        <select value={filters.ticket} onChange={set('ticket')} aria-label="Ticket category">
          <option value="">All categories</option>
          {event.tickets.map((t) => <option key={t._id} value={t._id}>{t.name}</option>)}
        </select>
        <input type="date" value={filters.from} onChange={set('from')} aria-label="Registered from" />
        <input type="date" value={filters.to} onChange={set('to')} aria-label="Registered to" />
        <button onClick={exportCsv}>Export CSV</button>
      </div>
      <Alert>{error || list.error}</Alert>
      {list.loading && <Spinner />}
      {list.data && !list.loading && list.data.total === 0 && <Empty>No participants found.</Empty>}
      {list.data && !list.loading && list.data.total > 0 && (
        <>
          <div className="table-wrap">
            <table>
              <thead><tr><th>ID</th><th>Name</th><th>Email</th><th>Phone</th><th>Ticket</th><th>Date</th><th /></tr></thead>
              <tbody>
                {list.data.registrations.map((r) => (
                  <tr key={r._id}>
                    <td>{r.registrationId}</td>
                    <td>{r.name}</td>
                    <td>{r.email}</td>
                    <td>{r.phone}</td>
                    <td>{r.ticketName}</td>
                    <td>{formatDate(r.createdAt)}</td>
                    <td><button onClick={() => setSelected(r)}>View</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="actions">
            <button disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
            <span>Page {list.data.page} of {list.data.pages} ({list.data.total} total)</span>
            <button disabled={page >= list.data.pages} onClick={() => setPage(page + 1)}>Next</button>
          </div>
        </>
      )}
      {selected && (
        <div className="card">
          <h3>{selected.name} · {selected.registrationId}</h3>
          <dl>
            {event.formFields.map((f) => (
              <div key={f.key}>
                <dt>{f.label}</dt>
                <dd>{[].concat(selected.answers?.[f.key] ?? '—').join(', ')}</dd>
              </div>
            ))}
          </dl>
          <button onClick={() => setSelected(null)}>Close</button>
        </div>
      )}
    </>
  );
}
