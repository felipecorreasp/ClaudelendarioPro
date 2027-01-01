import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { AuthContext } from '@/context/auth';
import { useCloudSync } from '@/context/useCloudSync';
import { useGoogleCalendarConnection } from '@/context/useGoogleCalendarConnection';
import { supabase } from '@/lib/supabase';
import { clearAppStorage, confirmLocalAccountSwitch, getLocalSnapshot, isSyncMetadataKey, readSyncMetadata, setLinking, updatedAtTime } from '@/lib/storage';

const unavailableSignIn = 'El inicio de sesión no está disponible en este momento. Inténtalo más tarde.';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(Boolean(supabase));
  const [authError, setAuthError] = useState('');
  const [generation, restartWorkspace] = useState(0);
  const [, refreshStorageView] = useState(0);
  const operationPending = useRef(false);
  const metadata = readSyncMetadata();
  const previousOwner = session && metadata.ownerId && metadata.ownerId !== session.user.id ? metadata.ownerId : null;
  const hasPreviousData = previousOwner ? Object.keys(getLocalSnapshot().state).length > 0 : false;
  const accountSwitch = previousOwner ? {
    hasPreviousData,
    mayHaveUnsyncedData: hasPreviousData && (!metadata.lastSyncedAt ||
      updatedAtTime(metadata.updated_at) !== updatedAtTime(metadata.lastSyncedAt)),
  } : null;
  const activeSession = previousOwner ? null : session;
  const sync = useCloudSync(activeSession?.user.id ?? null, generation);
  const googleCalendar = useGoogleCalendarConnection(activeSession);

  useEffect(() => {
    const refreshOwner = (event: StorageEvent) => {
      if (isSyncMetadataKey(event.key)) {
        const latest = readSyncMetadata();
        if (latest.ownerId !== metadata.ownerId) restartWorkspace((value) => value + 1);
        else if (previousOwner) refreshStorageView((value) => value + 1);
      }
    };
    window.addEventListener('storage', refreshOwner);
    return () => window.removeEventListener('storage', refreshOwner);
  }, [metadata.ownerId, previousOwner]);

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
      if (error) { console.error('Supabase getSession', error); setAuthError(unavailableSignIn); }
      setSession(data.session);
      setLoading(false);
    }).catch((error: unknown) => {
      if (!active || receivedEvent) return;
      console.error('Supabase getSession', error);
      setAuthError(unavailableSignIn);
      setLoading(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const signInWithGoogle = async () => {
    if (!supabase) {
      setAuthError(unavailableSignIn);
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
      console.error('Supabase Google sign-in', error);
      setAuthError(unavailableSignIn);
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
        console.error('Supabase sign-out sync flush', error);
        setAuthError('No se pudo guardar el respaldo antes de cerrar sesión. Inténtalo nuevamente.');
        return;
      }
    }
    try {
      if (supabase) {
        const { error } = await supabase.auth.signOut({ scope: 'local' });
        if (error) throw error;
      }
    } catch (error: unknown) {
      console.error('Supabase sign-out', error);
      setAuthError('No se pudo cerrar sesión. Inténtalo nuevamente.');
      return;
    }
    setSession(null);
    setAuthError('');
    clearAppStorage();
    window.location.reload();
  };

  const continueAccountSwitch = () => {
    if (!session || !previousOwner || operationPending.current) return;
    try {
      confirmLocalAccountSwitch(previousOwner, session.user.id);
      setAuthError('');
      restartWorkspace((value) => value + 1);
    } catch (error: unknown) {
      console.error('Confirm account switch', error);
      setAuthError('No se pudo cambiar de cuenta. Descarga el respaldo antes de volver a intentarlo.');
    }
  };

  const cancelAccountSwitch = async () => {
    if (!supabase || !previousOwner || operationPending.current) return;
    operationPending.current = true;
    try {
      const { error } = await supabase.auth.signOut({ scope: 'local' });
      if (error) throw error;
      setSession(null);
      setAuthError('');
    } catch (error: unknown) {
      console.error('Cancel account switch', error);
      setAuthError('No se pudo cerrar la sesión nueva. Tus datos locales siguen guardados.');
    } finally {
      operationPending.current = false;
    }
  };

  async function removeData(action: 'device' | 'account') {
    if (previousOwner || operationPending.current) return 'Hay otra operación de cuenta en curso.';
    operationPending.current = true;
    try {
      await sync.stop();
      if (readSyncMetadata().ownerId !== metadata.ownerId) return 'La cuenta de este navegador cambió. Revisa qué datos quieres borrar e inténtalo nuevamente.';
      if (supabase) {
        const { data } = await supabase.auth.getSession();
        if (data.session && data.session.user.id !== session?.user.id) return 'Se abrió otra cuenta. Revisa la sesión antes de borrar datos.';
      }
      if (action === 'account') {
        if (!supabase || !session) return 'Inicia sesión para eliminar tu cuenta.';
        const { error } = await supabase.rpc('delete_own_account', { expected_user_id: session.user.id, confirmation: 'ELIMINAR' });
        if (error) {
          console.error('Delete account', error);
          return error.code === 'PA001' ? 'Por seguridad, vuelve a iniciar sesión con Google y confirma la eliminación dentro de 10 minutos.'
            : 'No se pudo eliminar la cuenta. Tus datos locales se conservaron.';
        }
      }
      if (supabase && session) {
        const { error } = await supabase.auth.signOut({ scope: 'local' });
        if (error && action === 'device') throw error;
        if (error) console.error('Sign-out after account deletion', error);
      }
      clearAppStorage();
      setSession(null);
      window.location.reload();
      return null;
    } catch (error: unknown) {
      console.error('Clear account or device data', error);
      return action === 'account' ? 'No se pudo completar la limpieza en este navegador.' : 'No se pudo borrar la copia de este navegador.';
    } finally {
      operationPending.current = false;
      restartWorkspace((value) => value + 1);
    }
  }

  return (
    <AuthContext.Provider value={{
      user: activeSession?.user ?? null,
      session: activeSession,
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
      accountSwitch,
      continueAccountSwitch,
      cancelAccountSwitch,
      clearDeviceData: () => removeData('device'),
      deleteAccount: () => removeData('account'),
      requestSyncReview: sync.requestReview,
      cancelSyncReview: sync.cancelReview,
      resolveSyncReview: sync.resolve,
      clearAuthError: () => setAuthError(''),
    }}>
      {children}
    </AuthContext.Provider>
  );
}
