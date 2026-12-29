import { editEntry, saveEntry } from '@/components/calendar/calendarEntries';
import type { CalendarEvent } from '@/types';

interface AcademicTerm {
  code: string;
  start: string;
  end: string;
}

const markerPattern = /^academic-term:(\d{4}-[123]):(start|end)$/;
const dayMs = 86_400_000;

function dayTime(date: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return NaN;
  const time = Date.parse(date + 'T00:00:00Z');
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === date ? time : NaN;
}

export function termError({ code, start, end }: AcademicTerm): string {
  if (!/^\d{4}-[123]$/.test(code)) return 'Usa un semestre como 2027-1, 2027-2 o 2027-3 para TAV.';
  if (![start, end].every((date) => Number.isFinite(dayTime(date)))) return 'Completa ambas fechas.';
  if (start > end) return 'El fin de clases debe ser igual o posterior al inicio.';
  return '';
}

export function localDate(date = new Date()) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((part) => String(part).padStart(2, '0')).join('-');
}

export function readAcademicTerms(events: CalendarEvent[]): AcademicTerm[] {
  const terms = new Map<string, AcademicTerm>();
  for (const event of events) {
    const match = markerPattern.exec(event.id);
    if (!match) continue;
    const [, code, marker] = match;
    const term = terms.get(code) ?? { code, start: '', end: '' };
    if (marker === 'start') term.start = event.date;
    else term.end = event.date;
    terms.set(code, term);
  }
  return [...terms.values()].sort((a, b) => b.start.localeCompare(a.start) || b.code.localeCompare(a.code));
}

export function saveAcademicTerm(events: CalendarEvent[], term: AcademicTerm) {
  if (termError(term)) return events;
  const markers = (['start', 'end'] as const).map((kind) => {
    const id = `academic-term:${term.code}:${kind}`;
    const date = term[kind];
    const existing = events.find((event) => event.id === id);
    const base: CalendarEvent = existing ?? {
      id, date, title: `${kind === 'start' ? 'Inicio de clases' : 'Fin de clases'} · ${term.code}`,
      start: '00:00', end: '00:00', category: 'Clases', color: 'blue',
    };
    return saveEntry(id, { ...editEntry(base, true), kind: 'event', startDate: date, endDate: date, allDay: true, repeat: 'none' });
  });
  const byId = new Map(events.map((event) => [event.id, event]));
  for (const marker of markers) byId.set(marker.id, marker);
  return [...byId.values()];
}

export function termCountdown(term: AcademicTerm, today: string) {
  const total = (dayTime(term.end) - dayTime(term.start)) / dayMs + 1;
  const remaining = Math.min(total, Math.max(0, (dayTime(term.end) - dayTime(today)) / dayMs + 1));
  return { remaining, percent: Math.round(100 * remaining / total), startsIn: Math.max(0, (dayTime(term.start) - dayTime(today)) / dayMs) };
}

export type { AcademicTerm };
