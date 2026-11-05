import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';

import { api, getToken, setToken, SESSION_ENDED } from './api';

export interface AdminProfile {
  id: string;
  name: string;
  email: string;
  role: string;
  roleName: string;
  permissions: string[];
}

interface SessionValue {
  admin: AdminProfile | null;
  loading: boolean;
  signIn: (token: string, admin: AdminProfile) => void;
  signOut: () => void;
  can: (permission: string) => boolean;
}

const SessionContext = createContext<SessionValue | null>(null);

/** Holds the signed-in staff member. Restores the session from the saved token on load. */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [admin, setAdmin] = useState<AdminProfile | null>(null);
  const [loading, setLoading] = useState(() => getToken() !== null);

  useEffect(() => {
    if (!getToken()) return;
    let active = true;
    api
      .get<AdminProfile>('/admin/auth/me')
      .then((profile) => {
        if (active) setAdmin(profile);
      })
      .catch(() => setToken(null))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const ended = () => setAdmin(null);
    window.addEventListener(SESSION_ENDED, ended);
    return () => window.removeEventListener(SESSION_ENDED, ended);
  }, []);

  const signIn = useCallback((token: string, profile: AdminProfile) => {
    setToken(token);
    setAdmin(profile);
  }, []);

  const signOut = useCallback(() => {
    setToken(null);
    setAdmin(null);
  }, []);

  const can = useCallback((permission: string) => admin?.permissions.includes(permission) ?? false, [admin]);

  const value = useMemo(() => ({ admin, loading, signIn, signOut, can }), [admin, loading, signIn, signOut, can]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error('useSession must be used inside SessionProvider');
  return value;
}

/** Sends visitors without a session to the sign-in page, then back to where they were. */
export function RequireSession({ children }: { children: ReactNode }) {
  const { admin, loading } = useSession();
  const location = useLocation();
  if (loading) return <p className="muted" style={{ padding: 32 }}>Loading…</p>;
  if (!admin) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <>{children}</>;
}
