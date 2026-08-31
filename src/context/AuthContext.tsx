import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { AuthUser } from '@/lib/store';
import { db } from '@/lib/store';
import type { User } from '@/types';
import { isSupabaseConfigured, requireSupabase } from '@/lib/supabase';
import { currentUser } from '@/services/auth.service';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  hydrate: () => Promise<void>;
  setUser: (user: AuthUser | null) => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function demoInitialUser(): AuthUser | null {
  const token = localStorage.getItem('sns.books.session');
  if (!token) return null;
  try {
    const session = JSON.parse(token) as { userId: string };
    const record = db.read<User>('users').find((u) => u.id === session.userId);
    if (!record || record.disabled) return null;
    const { passwordHash: _ph, ...rest } = record;
    return { ...rest, token: `uid:${record.id}` };
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<AuthUser | null>(() =>
    isSupabaseConfigured() ? null : demoInitialUser(),
  );
  const [loading, setLoading] = useState(true);

  async function hydrate() {
    setLoading(true);
    try {
      if (isSupabaseConfigured()) {
        const u = await currentUser();
        setUserState(u);
      }
    } finally {
      setLoading(false);
    }
  }

  function setUser(u: AuthUser | null) {
    setUserState(u);
  }

  async function refreshUser() {
    if (!isSupabaseConfigured()) return;
    const u = await currentUser();
    setUserState(u);
  }

  useEffect(() => {
    void hydrate();
    if (!isSupabaseConfigured()) return;
    const sb = requireSupabase();
    const { data: sub } = sb.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        setUserState(null);
        return;
      }
      // Let the dedicated hydrate()/currentUser() resolve profile details;
      // just clear immediately on sign out.
      void currentUser().then((u) => {
        if (u) setUserState(u);
      });
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const value: AuthContextValue = {
    user,
    loading,
    hydrate,
    setUser,
    refreshUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}