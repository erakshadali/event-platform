import { Alert } from './ui.jsx';

export default function SaveBar({ state, label }) {
  return (
    <>
      <Alert>{state.error}</Alert>
      <Alert type="success">{state.ok}</Alert>
      <button type="button" className="primary" onClick={state.save} disabled={state.busy}>
        {state.busy ? 'Saving…' : label}
      </button>
    </>
  );
}
