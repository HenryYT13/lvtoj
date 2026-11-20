import { createContext, useContext, useEffect, useState } from 'react';
import { api, getToken, setToken } from './api';

const AuthCtx = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!getToken());

  useEffect(() => {
    if (!getToken()) return;
    api('/auth/me').then(setUser).catch(() => setToken(null)).finally(() => setLoading(false));
  }, []);

  const login = async (username, password) => {
    const r = await api('/auth/login', { method: 'POST', form: { username, password } });
    setToken(r.access_token); setUser(r.user); return r.user;
  };
  const loginWithGoogle = async (credential) => {
    const r = await api('/auth/google/login', { method: 'POST', body: { credential } });
    setToken(r.access_token); setUser(r.user); return r.user;
  };
  const register = async (username, password, acceptedPrivacy = false) => {
    const r = await api('/auth/register', { method: 'POST', body: { username, password, accepted_privacy: acceptedPrivacy } });
    if (r.access_token) {
      setToken(r.access_token);
      setUser(r.user);
    }
    return r;
  };
  const registerWithGoogle = async (credential, username, password, acceptedPrivacy = false) => {
    const r = await api('/auth/google/register', {
      method: 'POST',
      body: { credential, username, password, accepted_privacy: acceptedPrivacy },
    });
    return r;
  };
  const logout = () => { setToken(null); setUser(null); };
  const refreshUser = async () => {
    if (!getToken()) return null;
    const u = await api('/auth/me');
    setUser(u);
    return u;
  };

  return <AuthCtx.Provider value={{ user, loading, login, loginWithGoogle, register, registerWithGoogle, logout, refreshUser }}>{children}</AuthCtx.Provider>;
}

export const useAuth = () => useContext(AuthCtx);
