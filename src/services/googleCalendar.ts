import type { CalendarEntry } from '@/components/calendar/calendarEntries';

export const googleCalendarScope = 'https://www.googleapis.com/auth/calendar.events';
const eventsUrl = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';
const marker = 'claudelendarioEvent';

interface EventTime { date?: string; dateTime?: string; timeZone?: string }
export interface GoogleEvent {
  id: string;
  status?: string;
  summary?: string;
  description?: string;
  location?: string;
  start?: EventTime;
  end?: EventTime;
  recurringEventId?: string;
  extendedProperties?: { private?: Record<string, string> };
}

export class GoogleCalendarError extends Error {
  constructor(readonly status: number, readonly reconnect = false, message = 'No se pudo completar la operación en Google Calendar.') {
    super(message);
  }
}

async function request<T>(token: string, path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (init.body) headers.set('Content-Type', 'application/json');
  const response = await fetch(eventsUrl + path, { ...init, headers });
  if (!response.ok) {
    const detail = await response.json().catch(() => null);
    const insufficient = response.status === 403 && (
      detail?.error?.errors?.some(({ reason }: { reason?: string }) => reason === 'insufficientPermissions') ||
      detail?.error?.details?.some(({ reason }: { reason?: string }) => reason === 'ACCESS_TOKEN_SCOPE_INSUFFICIENT')
    );
    if (response.status === 401 || insufficient) {
      throw new GoogleCalendarError(response.status, true, 'La autorización de Google Calendar venció o no incluye acceso a eventos. Reconecta tu calendario.');
    }
    if (response.status === 403 && detail?.error?.errors?.some(({ reason }: { reason?: string }) =>
      reason === 'accessNotConfigured')) {
      throw new GoogleCalendarError(403, false, 'Habilita Google Calendar API en el proyecto de Google Cloud.');
    }
    throw new GoogleCalendarError(response.status, false, `Google Calendar devolvió un error (${response.status}).`);
  }
  return response.status === 204 ? undefined as T : response.json() as Promise<T>;
}

export function checkGoogleCalendarAccess(token: string, signal: AbortSignal) {
  return request<unknown>(token, '?maxResults=1&fields=kind', { signal });
}

export async function listGoogleEvents(token: string, options: {
  from?: string; to?: string; limit?: number; signal?: AbortSignal;
} = {}): Promise<GoogleEvent[]> {
  const query = new URLSearchParams({
    timeMin: options.from ?? new Date().toISOString(),
    singleEvents: 'true', orderBy: 'startTime', showDeleted: 'false',
    maxResults: String(options.limit ? Math.min(250, options.limit) : 250),
  });
  if (options.to) query.set('timeMax', options.to);
  const events: GoogleEvent[] = [];
  interface EventPage { items?: GoogleEvent[]; nextPageToken?: string }
  let pageToken: string | undefined;
  do {
    if (pageToken) query.set('pageToken', pageToken);
    const page = await request<EventPage>(token, `?${query}`, { signal: options.signal });
    events.push(...(page.items ?? []));
    if (options.limit && events.length >= options.limit) return events.slice(0, options.limit);
    pageToken = page.nextPageToken;
  } while (pageToken);
  return events;
}

export async function googleEventKey(ownerId: string, eventId: string) {
  const bytes = new TextEncoder().encode(JSON.stringify([ownerId, eventId]));
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return 'cl' + Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function stamp(date: string, time: string): string {
  // 24:00 is accepted by Date as the next midnight. Google needs an RFC 3339 timestamp.
  return new Date(`${date}T${time}:00`).toISOString();
}

export function googleEventPayload(entry: CalendarEntry, key: string) {
  const details = entry.details;
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  let start: EventTime;
  let end: EventTime;
  if (entry.task) {
    const nextDay = new Date(entry.date + 'T00:00:00Z');
    nextDay.setUTCDate(nextDay.getUTCDate() + 1);
    start = { date: entry.date };
    end = { date: nextDay.toISOString().slice(0, 10) };
  } else if (details) {
    start = details.start;
    end = details.end;
  } else {
    start = { dateTime: stamp(entry.date, entry.start), timeZone };
    end = { dateTime: stamp(entry.date, entry.end), timeZone };
  }
  return {
    summary: entry.title,
    description: details?.description ?? '',
    location: entry.location ?? '',
    start,
    end,
    recurrence: entry.task ? [] : details?.recurrence ?? [],
    transparency: details?.transparency ?? 'opaque',
    extendedProperties: { private: { [marker]: key } },
  };
}

async function ownedEvent(token: string, id: string, key: string): Promise<GoogleEvent | null> {
  try {
    const event = await request<GoogleEvent>(token, '/' + encodeURIComponent(id));
    if (event.status === 'cancelled') return null;
    if (event.extendedProperties?.private?.[marker] !== key) {
      throw new GoogleCalendarError(409, false, 'La copia de Google no está vinculada a este registro de Claudelendario.');
    }
    return event;
  } catch (error) {
    if (error instanceof GoogleCalendarError && [404, 410].includes(error.status)) return null;
    throw error;
  }
}

export async function upsertGoogleEvent(token: string, ownerId: string, entry: CalendarEntry): Promise<string> {
  const key = await googleEventKey(ownerId, entry.id);
  const payload = googleEventPayload(entry, key);
  const linked = entry.googleCalendarOwnerId === ownerId ? entry.googleEventId : undefined;

  async function patch(id: string): Promise<string> {
    const event = await request<GoogleEvent>(token, '/' + encodeURIComponent(id), {
      method: 'PATCH', body: JSON.stringify(payload),
    });
    return event.id;
  }

  if (linked && await ownedEvent(token, linked, key)) return patch(linked);
  try {
    const event = await request<GoogleEvent>(token, '', {
      method: 'POST', body: JSON.stringify({ ...payload, id: key }),
    });
    return event.id;
  } catch (error) {
    if (!(error instanceof GoogleCalendarError && error.status === 409)) throw error;
    // Handles concurrent exports and a retry after a lost response from POST.
    if (await ownedEvent(token, key, key)) return patch(key);
    throw new GoogleCalendarError(409, false, 'Google conserva una copia eliminada. Puedes restaurarla desde la papelera de Google Calendar y volver a exportar.');
  }
}

export async function deleteGoogleEvent(token: string, ownerId: string, entry: CalendarEntry) {
  if (entry.googleCalendarOwnerId !== ownerId || !entry.googleEventId) return;
  const id = entry.googleEventId;
  const key = await googleEventKey(ownerId, entry.id);
  if (!await ownedEvent(token, id, key)) return;
  try {
    await request<void>(token, '/' + encodeURIComponent(id), { method: 'DELETE' });
  } catch (error) {
    if (!(error instanceof GoogleCalendarError && [404, 410].includes(error.status))) throw error;
  }
}
