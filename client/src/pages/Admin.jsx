import { useState } from 'react';
import { api } from '../api.js';
import { Alert, Badge, Spinner, Stat, formatDate, useFetch } from '../components/ui.jsx';

export default function Admin() {
  const overview = useFetch('/admin/overview');
  const orgs = useFetch('/admin/organizations');
  const events = useFetch('/admin/events');
  const [error, setError] = useState('');

  if (!overview.data || !orgs.data || !events.data) {
    const failed = overview.error || orgs.error || events.error;
    return failed ? <Alert>{failed}</Alert> : <Spinner />;
  }

  const run = (action) => action().then(() => { orgs.reload(); events.reload(); }).catch((e) => setError(e.message));

  return (
    <>
      <h1>Platform admin</h1>
      <Alert>{error}</Alert>
      <div className="grid">
        <Stat label="Organizations" value={overview.data.organizations} />
        <Stat label="Events" value={overview.data.events} />
        <Stat label="Registrations" value={overview.data.registrations} />
      </div>
      <h2>Organizations</h2>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Name</th><th>Email</th><th>Events</th><th>Registrations</th><th>Status</th></tr></thead>
          <tbody>
            {orgs.data.organizations.map((o) => (
              <tr key={o.id}>
                <td>{o.name}</td><td>{o.email}</td><td>{o.events}</td><td>{o.registrations}</td>
                <td><button onClick={() => run(() => api.patch(`/admin/organizations/${o.id}/active`, { isActive: !o.isActive }))}>{o.isActive ? 'Deactivate' : 'Activate'}</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h2>Events</h2>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Title</th><th>Organization</th><th>Date</th><th>Status</th><th /></tr></thead>
          <tbody>
            {events.data.events.map((e) => (
              <tr key={e._id}>
                <td>{e.title}</td><td>{e.org?.name}</td><td>{formatDate(e.date)}</td><td><Badge status={e.status} /></td>
                <td>{e.status !== 'cancelled' && <button className="danger" onClick={() => window.confirm(`Take down "${e.title}"?`) && run(() => api.post(`/admin/events/${e._id}/takedown`))}>Take down</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
