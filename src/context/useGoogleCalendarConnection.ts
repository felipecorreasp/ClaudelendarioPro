import { useCallback, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { checkGoogleCalendarAccess, GoogleCalendarError, googleCalendarScope } from '@/services/googleCalendar';

const connectionKey = 'google-calendar-last-authorized-user';

export function useGoogleCalendarConnection(session: Session | null) {
  const user = session?.user;
  const token = session?.provider_token;
  const [validation, setValidation] = useState<{ token: string; status: 'connected' | 'expired' | 'error'; error?: string }>();
  const [connecting, setConnecting] = useState(false);
  const [connectError, setConnectError] = useState('');
  const result = validation?.token === token ? validation : undefined;
  const previouslyConnected = Boolean(user && sessionStorage.getItem(connectionKey) === user.id);

  useEffect(() => {
    if (!token || !user?.id) return;
    const controller = new AbortController();
    void checkGoogleCalendarAccess(token, controller.signal).then(() => {
      if (controller.signal.aborted) return;
      sessionStorage.setItem(connectionKey, user.id);
      setValidation({ token, status: 'connected' });
    }).catch((error: unknown) => {
      if (controller.signal.aborted) return;
      if (error instanceof GoogleCalendarError && error.reconnect) {
        setValidation({ token, status: 'expired' });
      } else {
        setValidation({ token, status: 'error', error: error instanceof GoogleCalendarError
          ? error.message : 'No hay conexión con Google Calendar. Intenta de nuevo.' });
      }
    });
    return () => controller.abort();
  }, [token, user?.id]);

  async function connect() {
    if (!supabase || !user || connecting) return;
    setConnecting(true);
    setConnectError('');
    try {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          scopes: googleCalendarScope,
          queryParams: { access_type: 'offline', prompt: 'consent', ...(user.email ? { login_hint: user.email } : {}) },
          redirectTo: window.location.origin,
        },
      });
      if (error || !data.url) throw error ?? new Error('Google no devolvió una URL de autorización.');
    } catch (error) {
      setConnectError(error instanceof Error ? error.message : 'No se pudo iniciar la conexión con Google Calendar.');
      setConnecting(false);
    }
  }

  const handleError = useCallback((error: unknown) => {
    if (token && error instanceof GoogleCalendarError && error.reconnect) {
      setValidation((current) => current?.token === token ? { token, status: 'expired' } : current);
    }
    return error instanceof GoogleCalendarError ? error.message : 'No hay conexión con Google Calendar. Intenta de nuevo.';
  }, [token]);

  const state = !user ? 'local' : token ? result?.status ?? 'checking' : previouslyConnected ? 'expired' : 'disconnected';
  return {
    state, connect, connecting, handleError, previouslyConnected,
    error: connectError || result?.error,
    credentials: user && token && state === 'connected' ? { token, ownerId: user.id } : null,
  };
}

export type GoogleCalendarConnection = ReturnType<typeof useGoogleCalendarConnection>;
