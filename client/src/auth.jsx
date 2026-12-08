import { createContext, useContext, useEffect, useState } from 'react';
import { api, getToken, setToken } from './api.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [org, setOrg] = useState(null);
  const [loading, setLoading] = useState(Boolean(getToken()));

  // Restore the session after a page refresh
  useEffect(() => {
    if (!getToken()) return;
    api.get('/auth/me')
      .then((d) => setOrg(d.org))
      .catch(() => setToken(null))
      .finally(() => setLoading(false));
  }, []);

  const signIn = ({ token, org: next }) => { setToken(token); setOrg(next); };
  const signOut = () => { setToken(null); setOrg(null); };

  return <AuthContext.Provider value={{ org, loading, signIn, signOut }}>{children}</AuthContext.Provider>;
}
