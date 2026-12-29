import { useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { AuthContext } from '@/context/auth';
import { useCloudSync } from '@/context/useCloudSync';
import { useGoogleCalendarConnection } from '@/context/useGoogleCalendarConnection';
import { supabase } from '@/lib/supabase';
import { clearAppStorage, setLinking } from '@/lib/storage';

function reportError(context: string, error: unknown): string {
  if (typeof error === 'object' && error !== null) {
    const message = 'message' in error && typeof error.message === 'string' ? error.message : 'Ocurrió un error inesperado.';
    const code = 'code' in error && typeof error.code === 'string' ? error.code : '';
    console.error(context, { message, code });
    return code ? message + ' (código ' + code + ')' : message;
  }
  console.error(context, error);
  return String(error);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(Boolean(supabase));
  const [authError, setAuthError] = useState('');
  const sync = useCloudSync(session?.user.id ?? null);
  const googleCalendar = useGoogleCalendarConnection(session);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    let receivedEvent = false;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      receivedEvent = true;
      setSession(nextSession);
      setLoading(false);
    });

    void supabase.auth.getSession().then(({ data, error }) => {
      if (!active || receivedEvent) return;
      if (error) setAuthError(reportError('Supabase getSession', error));
      setSession(data.session);
      setLoading(false);
    }).catch((error: unknown) => {
      if (!active || receivedEvent) return;
      setAuthError(reportError('Supabase getSession', error));
      setLoading(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const signInWithGoogle = async () => {
    if (!supabase) {
      setAuthError('Inicio de sesión no disponible: configura VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY.');
      return;
    }
    setAuthError('');
    try {
      setLinking(true);
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: window.location.origin },
      });
      if (error) throw error;
    } catch (error: unknown) {
      setLinking(false);
      setAuthError(reportError('Supabase Google sign-in', error));
    }
  };

  const signOut = async () => {
    setAuthError('');
    if (supabase && session) {
      try {
        if (!await sync.flush()) {
          setAuthError('Hay datos pendientes de sincronizar. La sesión sigue abierta para conservarlos en este navegador.');
          return;
        }
      } catch (error: unknown) {
        setAuthError(reportError('Supabase sign-out sync flush', error));
        return;
      }
    }
    try {
      if (supabase) {
        const { error } = await supabase.auth.signOut({ scope: 'local' });
        if (error) throw error;
      }
    } catch (error: unknown) {
      setAuthError(reportError('Supabase sign-out', error));
      return;
    }
    setSession(null);
    setAuthError('');
    clearAppStorage();
    window.location.reload();
  };

  return (
    <AuthContext.Provider value={{
      user: session?.user ?? null,
      session,
      googleCalendar,
      loading,
      authError,
      syncReview: sync.review,
      resolvingSync: sync.resolving,
      syncInitializing: sync.initializing,
      syncStatus: sync.status,
      workspaceVersion: sync.workspaceVersion,
      retrySync: sync.retry,
      signInWithGoogle,
      signOut,
      requestSyncReview: sync.requestReview,
      cancelSyncReview: sync.cancelReview,
      resolveSyncReview: sync.resolve,
      clearAuthError: () => setAuthError(''),
    }}>
      {children}
    </AuthContext.Provider>
  );
}
