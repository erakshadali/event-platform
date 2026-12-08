import { Link, useParams } from 'react-router-dom';
import { Alert, Spinner, formatDate, useFetch } from '../components/ui.jsx';

export default function Confirmation() {
  const { id } = useParams();
  const { data, error, loading } = useFetch(`/public/registrations/${id}`);
  if (loading) return <Spinner />;
  if (error) return <div className="center"><Alert>{error}</Alert></div>;
  const r = data.registration;

  return (
    <div className="card auth ticket">
      <h1>You're registered 🎉</h1>
      <p>{r.name}, your place at <strong>{r.eventTitle}</strong> is confirmed.</p>
      <p className="stub">Registration ID<br /><strong className="big">{r.registrationId}</strong></p>
      <p>Ticket: {r.ticketName}<br />{formatDate(r.date)}, {r.startTime}–{r.endTime}<br />{r.venue}</p>
      <button onClick={() => window.print()}>Print / save as PDF</button>
      <p><Link to={`/event/${r.eventSlug}`}>Back to the event page</Link></p>
    </div>
  );
}
