import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { Alert, Field } from '../components/ui.jsx';

function useAuthForm(send) {
  const { org, signIn } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [fields, setFields] = useState({});

  async function onSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setFields({});
    try {
      signIn(await send(new FormData(e.target)));
    } catch (err) {
      setError(err.message);
      setFields(err.fields || {});
    } finally {
      setBusy(false);
    }
  }
  return { org, busy, error, fields, onSubmit };
}

/** Shared frame for login and registration: what the product does, next to the form. */
function AuthLayout({ children }) {
  return (
    <div className="auth-page">
      <aside className="auth-side">
        <span className="brand">EventHub</span>
        <h2>Publish an event page and fill the seats.</h2>
        <ol className="steps">
          <li><strong>Create the event</strong> Date, venue, tickets and seat limit.</li>
          <li><strong>Design the page and form</strong> Choose the sections and questions, with no code.</li>
          <li><strong>Track registrations</strong> Search participants and export them to CSV.</li>
        </ol>
      </aside>
      <main className="auth-main">{children}</main>
    </div>
  );
}

export function Login() {
  const f = useAuthForm((fd) => api.post('/auth/login', Object.fromEntries(fd)));
  if (f.org) return <Navigate to="/dashboard" replace />;
  return (
    <AuthLayout>
    <form className="card auth" onSubmit={f.onSubmit}>
      <h1>Log in</h1>
      <Alert>{f.error}</Alert>
      <Field label="Email"><input name="email" type="email" required /></Field>
      <Field label="Password"><input name="password" type="password" required /></Field>
      <button className="primary" disabled={f.busy}>{f.busy ? 'Logging in…' : 'Log in'}</button>
      <p>New organization? <Link to="/register">Create an account</Link></p>
    </form>
    </AuthLayout>
  );
}

export function Register() {
  const f = useAuthForm((fd) => api.post('/auth/register', fd));
  if (f.org) return <Navigate to="/dashboard" replace />;
  return (
    <AuthLayout>
    <form className="card auth" onSubmit={f.onSubmit}>
      <h1>Register your organization</h1>
      <Alert>{f.error}</Alert>
      <Field label="Organization name" error={f.fields.name}><input name="name" required minLength={2} /></Field>
      <Field label="Email" error={f.fields.email}><input name="email" type="email" required /></Field>
      <Field label="Phone" error={f.fields.phone}><input name="phone" type="tel" required pattern="\+?[0-9][0-9\s\-]{6,14}" /></Field>
      <Field label="Password (8+ characters, letters and numbers)" error={f.fields.password}>
        <input name="password" type="password" required minLength={8} maxLength={72} />
      </Field>
      <Field label="Logo (optional, max 2 MB)"><input name="logo" type="file" accept="image/png,image/jpeg,image/webp,image/gif" /></Field>
      <Field label="Description"><textarea name="description" rows={3} maxLength={1000} /></Field>
      <button className="primary" disabled={f.busy}>{f.busy ? 'Creating…' : 'Create account'}</button>
      <p>Already registered? <Link to="/login">Log in</Link></p>
    </form>
    </AuthLayout>
  );
}
