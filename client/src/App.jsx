import { Link, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import { Spinner } from './components/ui.jsx';
import { Login, Register } from './pages/Auth.jsx';
import Dashboard from './pages/Dashboard.jsx';
import NewEvent from './pages/NewEvent.jsx';
import ManageEvent from './pages/manage/ManageEvent.jsx';
import PublicEvent from './pages/PublicEvent.jsx';
import Confirmation from './pages/Confirmation.jsx';
import Admin from './pages/Admin.jsx';

/** The server enforces access; this only keeps the UI on the right screen. */
function Private({ role }) {
  const { org, loading, signOut } = useAuth();
  if (loading) return <Spinner />;
  if (!org) return <Navigate to="/login" replace />;
  if (org.role !== role) return <Navigate to={org.role === 'admin' ? '/admin' : '/dashboard'} replace />;
  return (
    <>
      <nav className="nav">
        <Link to="/" className="brand">EventHub</Link>
        <span>{org.name}</span>
        <button onClick={signOut}>Log out</button>
      </nav>
      <main className="container"><Outlet /></main>
    </>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/event/:slug" element={<PublicEvent />} />
      <Route path="/registration/:id" element={<Confirmation />} />
      <Route element={<Private role="org" />}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/events/new" element={<NewEvent />} />
        <Route path="/events/:id/:tab?" element={<ManageEvent />} />
      </Route>
      <Route element={<Private role="admin" />}>
        <Route path="/admin" element={<Admin />} />
      </Route>
      <Route path="*" element={<div className="center">Page not found. <Link to="/">Go home</Link></div>} />
    </Routes>
  );
}
