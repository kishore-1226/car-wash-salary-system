import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest } from '../api/client';
import { AuthUser } from '../types';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  hasAdmin: boolean;
  refreshAuth: () => Promise<void>;
  login: (username: string, password: string) => Promise<AuthUser>;
  bootstrapAdmin: (username: string, password: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [hasAdmin, setHasAdmin] = useState(true);

  const refreshAuth = useCallback(async () => {
    setLoading(true);
    try {
      const setup = await apiRequest<{ hasAdmin: boolean }>('/auth/setup-status');
      setHasAdmin(setup.hasAdmin);
      if (setup.hasAdmin) {
        try {
          const me = await apiRequest<{ user: AuthUser }>('/auth/me');
          setUser(me.user);
        } catch {
          setUser(null);
        }
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAuth();
  }, [refreshAuth]);

  const login = async (username: string, password: string) => {
    const res = await apiRequest<{ user: AuthUser }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
    setUser(res.user);
    setHasAdmin(true);
    return res.user;
  };

  const bootstrapAdmin = async (username: string, password: string) => {
    const res = await apiRequest<{ user: AuthUser }>('/auth/bootstrap-admin', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
    setUser(res.user);
    setHasAdmin(true);
    return res.user;
  };

  const logout = async () => {
    await apiRequest('/auth/logout', { method: 'POST' });
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, hasAdmin, refreshAuth, login, bootstrapAdmin, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
