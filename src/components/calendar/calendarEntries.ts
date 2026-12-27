import type { CalendarEvent } from '@/types';
import { dateKey, daysUntil } from './studyPlan';

export const eventColors = [
  { id: '9', label: 'Azul', hex: '#3f68c7', name: 'royalblue', legacy: 'blue' },
  { id: '11', label: 'Rojo', hex: '#d94845', name: 'indianred', legacy: 'coral' },
  { id: '10', label: 'Verde', hex: '#16835b', name: 'seagreen', legacy: 'mint' },
  { id: '5', label: 'Amarillo', hex: '#c08a06', name: 'goldenrod', legacy: 'yellow' },
  { id: '3', label: 'Morado', hex: '#8c58bf', name: 'mediumpurple', legacy: 'lavender' },
  { id: '6', label: 'Naranja', hex: '#dc702c', name: 'chocolate', legacy: 'coral' },
  { id: '7', label: 'Turquesa', hex: '#128690', name: 'darkcyan', legacy: 'mint' },
  { id: '4', label: 'Rosa', hex: '#c85b84', name: 'palevioletred', legacy: 'coral' },
  { id: '8', label: 'Gris', hex: '#6c717b', name: 'slategray', legacy: 'blue' },
] as const;

const recurrenceRules = {
  none: '',
  daily: 'RRULE:FREQ=DAILY',
  weekly: 'RRULE:FREQ=WEEKLY',
  monthly: 'RRULE:FREQ=MONTHLY',
} as const;

export type Repeat = keyof typeof recurrenceRules;
type EventDate = { date: string; dateTime?: never } | { date?: never; dateTime: string; timeZone: string };

interface EventDetails {
  id: string;
  summary: string;
  description?: string;
  location?: string;
  start: EventDate;
  end: EventDate;
  colorId: string;
  recurrence: string[];
  transparency: 'opaque' | 'transparent';
  reminders: { useDefault: false; overrides: { method: 'popup'; minutes: number }[] };
}

export type CalendarEntry = CalendarEvent & {
  details?: EventDetails;
  task?: { duration: number; completed: boolean; colorId: string };
};

export type DisplayEntry = CalendarEntry & { allDay?: boolean; occurrence?: string };

export interface EntryDraft {
  kind: 'event' | 'task';
  title: string;
  startDate: string;
  endDate: string;
  dueDate: string;
  startTime: string;
  endTime: string;
  allDay: boolean;
  location: string;
  description: string;
  colorId: string;
  repeat: Repeat;
  category: CalendarEvent['category'];
  availability: EventDetails['transparency'];
  reminder: string;
  duration: string;
  completed: boolean;
}

export const calendarCategories: CalendarEvent['category'][] = ['Clases', 'Evaluaciones', 'Personal'];
export const categoryColors: Record<CalendarEvent['category'], CalendarEvent['color']> = {
  Clases: 'blue', Evaluaciones: 'coral', Personal: 'yellow',
};

export function entryColor(entry: CalendarEntry) {
  return eventColors.find(({ id }) => id === (entry.task?.colorId ?? entry.details?.colorId))
    ?? eventColors.find(({ legacy }) => legacy === entry.color) ?? eventColors[0];
}

export function shiftDate(date: string, days: number) {
  const value = new Date(date + 'T00:00:00Z');
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().split('T')[0];
}

function repeatOf(entry: CalendarEntry): Repeat {
  const rule = entry.details?.recurrence[0];
  return (Object.keys(recurrenceRules) as Repeat[]).find((key) => recurrenceRules[key] === rule) ?? 'none';
}

export function editEntry(entry: CalendarEntry, allDayDefault: boolean): EntryDraft {
  const details = entry.details;
  return {
    kind: entry.task ? 'task' : 'event',
    title: entry.title,
    startDate: entry.date,
    endDate: details?.end.date ? shiftDate(details.end.date, -1) : details?.end.dateTime?.slice(0, 10) ?? entry.date,
    dueDate: entry.date,
    startTime: entry.start,
    endTime: entry.end,
    allDay: Boolean(details?.start.date ?? (entry.task || allDayDefault)),
    location: entry.location ?? '',
    description: details?.description ?? '',
    colorId: entryColor(entry).id,
    repeat: repeatOf(entry),
    category: entry.category,
    availability: details?.transparency ?? 'opaque',
    reminder: String(details?.reminders.overrides[0]?.minutes ?? ''),
    duration: String(entry.task?.duration ?? 30),
    completed: entry.task?.completed ?? false,
  };
}

function timedDate(date: string, time: string, timeZone: string): EventDate {
  const local = date + 'T' + time + ':00';
  const offset = -new Date(local).getTimezoneOffset();
  const hours = String(Math.floor(Math.abs(offset) / 60)).padStart(2, '0');
  const minutes = String(Math.abs(offset) % 60).padStart(2, '0');
  return { dateTime: local + (offset < 0 ? '-' : '+') + hours + ':' + minutes, timeZone };
}

function calendarApiId(id: string) {
  const compact = id.replace(/-/g, '');
  if (/^[0-9a-f]{32}$/.test(compact)) return compact;
  return 'c' + Array.from(new TextEncoder().encode(id), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function saveEntry(id: string, draft: EntryDraft): CalendarEntry {
  const color = eventColors.find((item) => item.id === draft.colorId) ?? eventColors[0];
  const title = draft.title.trim();
  if (draft.kind === 'task') {
    return {
      id, title, date: draft.dueDate, start: '00:00', end: '00:00', category: 'Personal', color: color.legacy,
      task: { duration: Number(draft.duration), completed: draft.completed, colorId: color.id },
    };
  }
  const location = draft.location.trim() || undefined;
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return {
    id, title, date: draft.startDate, start: draft.startTime, end: draft.endTime,
    category: draft.category, color: color.legacy, location,
    details: {
      id: calendarApiId(id), summary: title, description: draft.description.trim() || undefined, location,
      start: draft.allDay ? { date: draft.startDate } : timedDate(draft.startDate, draft.startTime, timeZone),
      end: draft.allDay ? { date: shiftDate(draft.endDate, 1) } : timedDate(draft.endDate, draft.endTime, timeZone),
      colorId: color.id,
      recurrence: draft.repeat === 'none' ? [] : [recurrenceRules[draft.repeat]],
      transparency: draft.availability,
      reminders: { useDefault: false, overrides: draft.reminder === '' ? [] : [{ method: 'popup', minutes: Number(draft.reminder) }] },
    },
  };
}

export function entrySpan(entry: CalendarEntry) {
  const end = entry.details?.end;
  const endDate = end?.date ?? end?.dateTime?.slice(0, 10) ?? entry.date;
  const allDay = Boolean(entry.task || entry.details?.start.date);
  const endsAtMidnight = endDate > entry.date && entry.end === '00:00';
  return {
    allDay,
    endDate,
    lastDate: endDate > entry.date && (allDay || endsAtMidnight) ? shiftDate(endDate, -1) : endDate,
  };
}

export function occurrenceDates(entry: CalendarEntry, from: string, to: string) {
  const first = entry.date;
  if (to < first || to < from) return [];
  const repeat = repeatOf(entry);
  if (repeat === 'none') return first >= from ? [first] : [];
  if (repeat !== 'monthly') {
    const step = repeat === 'weekly' ? 7 : 1;
    const offset = Math.max(0, Math.ceil(daysUntil(first, from) / step) * step);
    const count = Math.floor((daysUntil(first, to) - offset) / step) + 1;
    return Array.from({ length: count }, (_, index) => shiftDate(first, offset + index * step));
  }
  const monthNumber = (day: string) => Number(day.slice(0, 4)) * 12 + Number(day.slice(5, 7)) - 1;
  const startMonth = Math.max(monthNumber(first), monthNumber(from));
  const endMonth = monthNumber(to);
  const dayOfMonth = first.slice(8);
  const dates: string[] = [];
  for (let month = startMonth; month <= endMonth; month++) {
    const candidate = String(Math.floor(month / 12)).padStart(4, '0') + '-' + String(month % 12 + 1).padStart(2, '0') + '-' + dayOfMonth;
    if (candidate >= from && candidate <= to && shiftDate(candidate, 0) === candidate) dates.push(candidate);
  }
  return dates;
}

export function nextOccurrence(entry: CalendarEntry, from: string) {
  if (entry.date >= from) return entry.date;
  // A monthly event on the 31st can skip the following month.
  return occurrenceDates(entry, from, shiftDate(from, 62))[0];
}

export function displayEntries(entries: CalendarEntry[], days: Date[]): DisplayEntry[] {
  const dates = days.map(dateKey);
  const from = dates[0];
  const to = dates[dates.length - 1];
  return entries.flatMap((entry) => {
    const { allDay, lastDate, endDate } = entrySpan(entry);
    const duration = daysUntil(entry.date, lastDate);
    const endingOffset = daysUntil(entry.date, endDate);
    return occurrenceDates(entry, shiftDate(from, -duration), to).flatMap((occurrence) => {
      const last = shiftDate(occurrence, duration);
      const end = shiftDate(occurrence, endingOffset);
      return dates.filter((date) => date >= occurrence && date <= last).map((date) => ({
        ...entry, date, occurrence, allDay,
        start: allDay || date !== occurrence ? '00:00' : entry.start,
        end: allDay || date !== end ? '24:00' : entry.end,
      }));
    });
  });
}
