import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { AuthContext } from '@/context/auth';
import { supabase } from '@/lib/supabase';
import { getLocalAppState, replaceLocalAppState } from '@/lib/storage';

function describeError(error: unknown): { message: string; code?: string } {
  let message = error instanceof Error ? error.message : 'Ocurrió un error inesperado.';
  let code: string | undefined;

  if (typeof error === 'object' && error !== null) {
    if ('message' in error && typeof error.message === 'string') message = error.message;
    if ('code' in error && typeof error.code === 'string') code = error.code;
  }

  return { message, code };
}

function reportError(context: string, error: unknown): string {
  const details = describeError(error);
  console.error(context, details);
  return details.code ? `${details.message} (código: ${details.code})` : details.message;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState('');
  const [syncConflict, setSyncConflict] = useState(false);
  const [resolvingSync, setResolvingSync] = useState(false);
  const [syncReadyUserId, setSyncReadyUserId] = useState<string | null>(null);
  const initializedUserId = useRef<string | null>(null);
  const pendingUserId = useRef<string | null>(null);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let active = true;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (active) setSession(nextSession);
    });

    void supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) setAuthError(reportError('Supabase getSession', error));
      setSession(data.session);
      setLoading(false);
    }).catch((error: unknown) => {
      if (!active) return;
      setAuthError(reportError('Supabase getSession', error));
      setLoading(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    const userId = session?.user.id;
    if (!userId) {
      initializedUserId.current = null;
      pendingUserId.current = null;
      setSyncReadyUserId(null);
      setSyncConflict(false);
      return;
    }
    if (pendingUserId.current && pendingUserId.current !== userId) {
      pendingUserId.current = null;
      setSyncConflict(false);
    }
    if (initializedUserId.current && initializedUserId.current !== userId) {
      initializedUserId.current = null;
      setSyncReadyUserId(null);
    }
    if (!supabase || initializedUserId.current === userId || pendingUserId.current === userId) return;

    let active = true;
    void (async () => {
      const { data, error } = await supabase
        .from('user_app_state')
        .select('state_json')
        .eq('user_id', userId)
        .maybeSingle();
      if (error) throw error;
      if (!active) return;

      const cloudState = data?.state_json;
      if (data && (!cloudState || typeof cloudState !== 'object' || Array.isArray(cloudState) || Object.keys(cloudState).length > 0)) {
        pendingUserId.current = userId;
        setSyncConflict(true);
        return;
      }

      const { error: uploadError } = await supabase.from('user_app_state').upsert(
        {
          user_id: userId,
          state_json: getLocalAppState(),
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' }
      );
      if (uploadError) throw uploadError;
      if (!active) return;
      initializedUserId.current = userId;
      setSyncReadyUserId(userId);
    })().catch((error: unknown) => {
      if (active) setAuthError(`No se pudo sincronizar tu estado: ${reportError('Supabase user_app_state initial sync', error)}`);
    });

    return () => { active = false; };
  }, [session?.user.id]);

  useEffect(() => {
    const userId = session?.user.id;
    if (!supabase || !userId || syncReadyUserId !== userId || initializedUserId.current !== userId) return;
    const client = supabase;

    let timer: ReturnType<typeof setTimeout> | undefined;
    const uploadState = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        void Promise.resolve(client.from('user_app_state').upsert({
          user_id: userId,
          state_json: getLocalAppState(),
          updated_at: new Date().toISOString(),
        }, { onConflict: 'user_id' })).then(({ error }) => {
          if (error) setAuthError(`No se pudo sincronizar tu estado: ${reportError('Supabase user_app_state update', error)}`);
        }).catch((error: unknown) => {
          setAuthError(`No se pudo sincronizar tu estado: ${reportError('Supabase user_app_state update', error)}`);
        });
      }, 500);
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key?.startsWith('claudelendario-')) uploadState();
    };

    window.addEventListener('claudelendario-storage-change', uploadState);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('claudelendario-storage-change', uploadState);
      window.removeEventListener('storage', onStorage);
      if (timer) clearTimeout(timer);
    };
  }, [session?.user.id, syncReadyUserId]);

  const signInWithGoogle = async () => {
    if (!supabase) {
      setAuthError('Inicia sesión no disponible: configura VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY.');
      return;
    }
    setAuthError('');
    try {
      const { error } = await supabase.auth.signInWithOAuth({ provider: 'google' });
      if (error) setAuthError(reportError('Supabase Google sign-in', error));
    } catch (error: unknown) {
      setAuthError(reportError('Supabase Google sign-in', error));
    }
  };

  const signOut = async () => {
    if (!supabase) return;
    setAuthError('');
    try {
      const { error } = await supabase.auth.signOut();
      if (error) setAuthError(reportError('Supabase sign-out', error));
    } catch (error: unknown) {
      setAuthError(reportError('Supabase sign-out', error));
    }
  };

  const resolveSyncConflict = async (choice: 'cloud' | 'local') => {
    const userId = session?.user.id;
    if (!supabase || !userId || pendingUserId.current !== userId) return;
    setResolvingSync(true);
    setAuthError('');
    try {
      if (choice === 'cloud') {
        const { data, error } = await supabase
          .from('user_app_state')
          .select('state_json')
          .eq('user_id', userId)
          .single();
        if (error) throw error;
        if (!data.state_json || typeof data.state_json !== 'object' || Array.isArray(data.state_json)) {
          throw new Error('Los datos guardados en la nube tienen un formato no válido.');
        }
        replaceLocalAppState(data.state_json);
      } else {
        const { error } = await supabase.from('user_app_state').upsert({
          user_id: userId,
          state_json: getLocalAppState(),
          updated_at: new Date().toISOString(),
        }, { onConflict: 'user_id' });
        if (error) throw error;
      }
      initializedUserId.current = userId;
      setSyncReadyUserId(userId);
      pendingUserId.current = null;
      setSyncConflict(false);
      if (choice === 'cloud') window.location.reload();
    } catch (error: unknown) {
      setAuthError(`No se pudo resolver la sincronización: ${reportError('Supabase user_app_state conflict resolution', error)}`);
    } finally {
      setResolvingSync(false);
    }
  };

  return (
    <AuthContext.Provider value={{
      user: session?.user ?? null,
      session,
      loading,
      authError,
      syncConflict,
      resolvingSync,
      signInWithGoogle,
      signOut,
      resolveSyncConflict,
      clearAuthError: () => setAuthError(''),
    }}>
      {children}
    </AuthContext.Provider>
  );
}
