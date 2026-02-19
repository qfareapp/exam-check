import React, { createContext, useContext, useMemo, useState } from 'react';
import api, { setAuthToken } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);

  const value = useMemo(
    () => ({
      user,
      token,
      async login(email, password) {
        const { data } = await api.post('/auth/login', { email, password });
        setUser(data.user);
        setToken(data.token);
        setAuthToken(data.token);
      },
      async register(name, email, password) {
        await api.post('/auth/register', { name, email, password });
      },
      logout() {
        setUser(null);
        setToken(null);
        setAuthToken(null);
      },
    }),
    [user, token]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
