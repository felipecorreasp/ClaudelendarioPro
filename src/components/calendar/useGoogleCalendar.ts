import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/context/useAuth';
import { deleteGoogleEvent, listGoogleEvents, upsertGoogleEvent } from '@/services/googleCalendar';
import type { GoogleEvent } from '@/services/googleCalendar';
import type { CalendarEntry } from './calendarEntries';

export function useGoogleCalendar(from: string, to: string) {
  const { googleCalendar: connection } = useAuth();
  const { token, ownerId } = connection.credentials ?? {};
  const { handleError } = connection;
  const [visible, setVisible] = useState(false);
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{ key: string; events: GoogleEvent[]; error?: string }>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ error: boolean; text: string }>();
  const pending = useRef(false);
  const key = visible && token ? JSON.stringify([ownerId, from, to, revision]) : '';

  useEffect(() => {
    if (!key || !token) return;
    const controller = new AbortController();
    void listGoogleEvents(token, { from, to, signal: controller.signal }).then((events) => {
      if (!controller.signal.aborted) setResult({ key, events });
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) setResult({ key, events: [], error: handleError(error) });
    });
    return () => controller.abort();
  }, [key, token, from, to, handleError]);

  async function run(action: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setMessage(undefined);
    try {
      await action();
      setRevision((current) => current + 1);
    } catch (error) {
      setMessage({ error: true, text: handleError(error) });
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  async function exportEntry(entry: CalendarEntry, onLink: (link: Pick<CalendarEntry, 'googleEventId' | 'googleCalendarOwnerId'>) => void) {
    if (!token || !ownerId) return;
    await run(async () => {
      const id = await upsertGoogleEvent(token, ownerId, entry);
      onLink({ googleEventId: id, googleCalendarOwnerId: ownerId });
      setMessage({ error: false, text: 'Guardado en Google Calendar.' });
    });
  }

  async function removeEntry(entry: CalendarEntry, onRemove: () => void) {
    if (!entry.googleEventId) {
      onRemove();
      return;
    }
    if (!token || !ownerId || entry.googleCalendarOwnerId !== ownerId) {
      setMessage({ error: true, text: 'Conecta la cuenta de Google con la que exportaste este evento para eliminar ambas copias.' });
      return;
    }
    await run(async () => {
      await deleteGoogleEvent(token, ownerId, entry);
      onRemove();
    });
  }

  const current = key && result?.key === key ? result : undefined;
  return {
    visible, setVisible, busy, message, clearMessage: () => setMessage(undefined), ownerId,
    listed: current?.events ?? [], listError: current?.error, loading: Boolean(key && !current),
    exportEntry, removeEntry, connected: Boolean(token),
  };
}
