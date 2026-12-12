import { createContext, useContext, useEffect, useState } from 'react';
import { api, getToken, setToken } from './api';

const AuthCtx = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!getToken());

  useEffect(() => {
    const initial = getToken();
    if (!initial) return;
    api('/auth/me')
      .then(u => { if (getToken() === initial) setUser(u); })
      .catch((err) => {
        if (getToken() === initial && err?.status === 401) {
          setToken(null);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const login = async (username, password) => {
    const r = await api('/auth/login', { method: 'POST', form: { username, password } });
    if (r.two_factor_required) {
      return r;
    }
    setToken(r.access_token);
    setUser(r.user);
    return r.user;
  };
  const loginWithGoogle = async (credential) => {
    const r = await api('/auth/google/login', { method: 'POST', body: { credential } });
    if (r.two_factor_required) {
      return r;
    }
    setToken(r.access_token);
    setUser(r.user);
    return r.user;
  };
  const verify2FALogin = async (tempToken, code) => {
    const r = await api('/auth/2fa/verify-login', {
      method: 'POST',
      body: { temp_token: tempToken, code },
    });
    setToken(r.access_token);
    setUser(r.user);
    return r.user;
  };
  const resendZaloOTP = async (tempToken) => {
    return await api('/auth/2fa/resend-zalo-otp', {
      method: 'POST',
      body: { temp_token: tempToken },
    });
  };
  const register = async (username, password, acceptedPrivacy = false, consentMeta = {}) => {
    const r = await api('/auth/register', {
      method: 'POST',
      body: {
        username,
        password,
        accepted_privacy: acceptedPrivacy,
        accepted_terms: consentMeta.acceptedTerms ?? false,
        age_band: consentMeta.ageBand || 'unknown',
        guardian_acknowledged: Boolean(consentMeta.guardianAcknowledged),
      },
    });
    if (r.access_token) {
      setToken(r.access_token);
      setUser(r.user);
    }
    return r;
  };
  const registerWithGoogle = async (credential, username, password, acceptedPrivacy = false, consentMeta = {}) => {
    const r = await api('/auth/google/register', {
      method: 'POST',
      body: {
        credential,
        username,
        password,
        accepted_privacy: acceptedPrivacy,
        accepted_terms: consentMeta.acceptedTerms ?? false,
        age_band: consentMeta.ageBand || 'unknown',
        guardian_acknowledged: Boolean(consentMeta.guardianAcknowledged),
      },
    });
    return r;
  };
  const logout = () => {
    const revoke = api('/auth/sessions/revoke', { method: 'POST' });
    setToken(null);
    setUser(null);
    return revoke.then(() => true, err => err?.status === 401);
  };
  const refreshUser = async () => {
    if (!getToken()) return null;
    const u = await api('/auth/me');
    setUser(u);
    return u;
  };

  return (
    <AuthCtx.Provider
      value={{
        user,
        loading,
        login,
        loginWithGoogle,
        verify2FALogin,
        resendZaloOTP,
        register,
        registerWithGoogle,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthCtx.Provider>
  );
}

export const useAuth = () => useContext(AuthCtx);
