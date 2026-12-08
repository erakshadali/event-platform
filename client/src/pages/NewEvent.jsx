import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import EventBasicsForm from '../components/EventBasicsForm.jsx';

export default function NewEvent() {
  const navigate = useNavigate();
  return (
    <>
      <h1>Create event</h1>
      <p className="muted">Step 1 of 5: details. Next you will build the page, the form and the tickets, then publish.</p>
      <EventBasicsForm
        submitLabel="Create and continue"
        onSave={async (values) => {
          const { event } = await api.post('/events', values);
          navigate(`/events/${event._id}/page`);
        }}
      />
    </>
  );
}
