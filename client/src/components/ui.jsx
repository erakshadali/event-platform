import { useCallback, useEffect, useState } from 'react';
import { api, asset } from '../api.js';

/** Load data from the API with loading and error states. */
export function useFetch(path) {
  const [state, setState] = useState({ data: null, error: '', loading: true });
  const load = useCallback(() => {
    setState((s) => ({ ...s, loading: true, error: '' }));
    return api.get(path)
      .then((data) => setState({ data, error: '', loading: false }))
      .catch((e) => setState({ data: null, error: e.message, loading: false }));
  }, [path]);
  useEffect(() => { load(); }, [load]);
  return { ...state, reload: load };
}

export const Spinner = () => <div className="center muted" role="status">Loading…</div>;
export const Alert = ({ type = 'error', children }) => (children ? <div className={`alert ${type}`} role="alert">{children}</div> : null);
export const Empty = ({ children }) => <div className="empty">{children}</div>;
export const Badge = ({ status }) => <span className={`badge ${status}`}>{status}</span>;
export const Stat = ({ label, value }) => <div className="card stat"><strong>{value}</strong><span>{label}</span></div>;

export const Field = ({ label, error, children }) => (
  <label className="field">
    <span>{label}</span>
    {children}
    {error && <small className="error">{error}</small>}
  </label>
);

export const formatDate = (d) => new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

export function ImageInput({ label, value, onChange }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function pick(e) {
    const file = e.target.files[0];
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const fd = new FormData();
      fd.append('image', file);
      onChange((await api.post('/events/upload', fd)).url);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  }

  return (
    <div className="field">
      <span>{label}</span>
      {value && <img className="thumb" src={asset(value)} alt="" />}
      <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={pick} disabled={busy} />
      {busy && <small className="muted">Uploading…</small>}
      {value && <button type="button" className="link" onClick={() => onChange('')}>Remove</button>}
      {error && <small className="error">{error}</small>}
    </div>
  );
}

/** Up / down / remove controls shared by the section and form builders. */
export function RowActions({ index, length, onMove, onRemove }) {
  return (
    <span className="row-actions">
      <button type="button" onClick={() => onMove(index, -1)} disabled={index === 0} aria-label="Move up">↑</button>
      <button type="button" onClick={() => onMove(index, 1)} disabled={index === length - 1} aria-label="Move down">↓</button>
      {onRemove && <button type="button" onClick={() => onRemove(index)} aria-label="Remove">✕</button>}
    </span>
  );
}

export function move(list, index, step) {
  const next = [...list];
  [next[index], next[index + step]] = [next[index + step], next[index]];
  return next;
}
