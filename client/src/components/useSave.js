import { useState } from 'react';

/** Busy, success and error state for a "Save" button. */
export default function useSave(action) {
  const [state, setState] = useState({ busy: false, error: '', ok: '' });
  async function save() {
    setState({ busy: true, error: '', ok: '' });
    try {
      await action();
      setState({ busy: false, error: '', ok: 'Saved.' });
    } catch (e) {
      setState({ busy: false, error: e.message, ok: '' });
    }
  }
  return { ...state, save };
}
