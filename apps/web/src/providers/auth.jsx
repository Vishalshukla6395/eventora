import { useEffect, useState } from 'react';
import { AuthContext } from './auth-context';
import { useQueryClient } from '@tanstack/react-query';
import { api, jsonBody, refreshAuth, setToken } from '../lib/api';

export function AuthProvider({ children }) {
  const [organization, setOrganization] = useState(null);
  const [loading, setLoading] = useState(true);
  const client = useQueryClient();
  useEffect(() => {
    let active = true;
    api('/auth/session')
      .then((state) => (state.authenticated ? refreshAuth() : null))
      .then((r) => {
        if (active && r) setOrganization(r.organization);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    const expired = () => {
      setOrganization(null);
      client.clear();
    };
    window.addEventListener('eventora:session-expired', expired);
    return () => {
      active = false;
      window.removeEventListener('eventora:session-expired', expired);
    };
  }, [client]);
  async function signIn(path, values) {
    const r = await api(`/auth/${path}`, { method: 'POST', body: jsonBody(values) });
    setToken(r.accessToken);
    client.clear();
    setOrganization(r.organization);
  }
  async function logout() {
    await api('/auth/logout', { method: 'POST' });
    setToken(null);
    setOrganization(null);
    client.clear();
  }
  return (
    <AuthContext.Provider
      value={{ organization, loading, signIn, logout, updateOrganization: setOrganization }}
    >
      {children}
    </AuthContext.Provider>
  );
}
