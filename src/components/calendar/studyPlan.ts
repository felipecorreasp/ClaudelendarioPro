import type { CalendarEvent } from '@/types';

export type Intensity = 'Tranquilo' | 'Normal' | 'Intenso';

export const dailyMinutes: Record<Intensity, number> = { Tranquilo: 30, Normal: 60, Intenso: 90 };
export const weekdays = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
export const studyStorageKey = 'claudelendario-study-v1';

export interface StudyTask {
  id: string;
  title: string;
  minutes: number;
  due: string;
  done: boolean;
}

export interface FixedBlock {
  id: string;
  title: string;
  weekday: number;
  start: string;
  end: string;
}

export interface StudySettings {
  intensity: Intensity;
  start: string;
  end: string;
  freeDays: number[];
  priorities: string;
  reminders: boolean;
  volume: number;
  sharing: { streak: boolean; minutes: boolean; achievements: boolean };
}

export interface StudySession {
  id: string;
  startedAt: number;
  minutes: number;
}

export interface StudyTimer {
  id: string;
  label: string;
  phase: 'focus' | 'break' | 'confirm';
  duration: number;
  remaining: number;
  deadline: number | null;
  startedAt: number | null;
}

export interface StudyState {
  settings: StudySettings;
  tasks: StudyTask[];
  fixedBlocks: FixedBlock[];
  sessions: StudySession[];
  tiredDays: string[];
  timer: StudyTimer | null;
  studyBlockOverrides?: Record<string, PlannedEvent | null>;
}

export type PlannedEvent = CalendarEvent & { kind: 'study' | 'fixed' };
const legacyAutomaticStudyId = /^study:\d{4}-\d{2}-\d{2}:\d{2}:\d{2}$/;

export function removeAutomaticStudyEvents(events: CalendarEvent[]) {
  return events.filter(({ id }) => !legacyAutomaticStudyId.test(id));
}

export function cleanAutomaticStudyBlocks(state: StudyState): StudyState {
  if (!state.studyBlockOverrides) return state;
  const stored = Object.entries(state.studyBlockOverrides);
  const manual = stored.filter(([id, block]) => block && !legacyAutomaticStudyId.test(id) && !legacyAutomaticStudyId.test(block.id));
  return manual.length === stored.length ? state : { ...state, studyBlockOverrides: Object.fromEntries(manual) };
}

export function studyBlocksInRange(state: StudyState, firstDay: string, lastDay: string): PlannedEvent[] {
  return Object.values(state.studyBlockOverrides ?? {})
    .filter((block): block is PlannedEvent => Boolean(block && !legacyAutomaticStudyId.test(block.id)
      && block.date >= firstDay && block.date <= lastDay))
    .sort((first, second) => first.date.localeCompare(second.date) || first.start.localeCompare(second.start));
}

export function newStudyBlock(date: string, settings: StudySettings): PlannedEvent {
  const start = minutes(settings.start);
  const end = Math.min(start + 25, minutes(settings.end));
  return {
    id: 'study:manual:' + crypto.randomUUID(), date, title: '',
    start: settings.start, end: timeAt(end), kind: 'study', category: 'Personal', color: 'mint',
  };
}

export const initialStudyState: StudyState = {
  settings: {
    intensity: 'Normal', start: '16:00', end: '21:00', freeDays: [], priorities: '',
    reminders: false, volume: 45, sharing: { streak: true, minutes: true, achievements: true },
  },
  tasks: [], fixedBlocks: [], sessions: [], tiredDays: [], timer: null,
};

export function dateKey(date: Date) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part) => String(part).padStart(2, '0')).join('-');
}

export function addDays(date: Date, days: number) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

export function weekStart(date: Date) {
  return addDays(date, -((date.getDay() + 6) % 7));
}

export function minutes(time: string) {
  const [hour, minute] = time.split(':').map(Number);
  return hour * 60 + minute;
}

function timeAt(minute: number) {
  return String(Math.floor(minute / 60)).padStart(2, '0') + ':' + String(minute % 60).padStart(2, '0');
}

export function daysUntil(from: string, to: string) {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86400000);
}

export function upcomingAssessments(events: CalendarEvent[], today: string) {
  return events.filter((event) => event.category === 'Evaluaciones' && event.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start));
}

export function studyPriorities(value: string) {
  return [...new Set(value.split(',').map((title) => title.trim()).filter(Boolean))];
}

export function fixedEvents(day: Date, blocks: FixedBlock[]): PlannedEvent[] {
  const date = dateKey(day);
  const weekday = (day.getDay() + 6) % 7;
  return blocks.filter((block) => block.weekday === weekday).map(({ id, title, start, end }) => ({
    id: 'fixed:' + id + ':' + date, date, title, start, end, kind: 'fixed',
    location: 'Bloque fijo', category: 'Personal', color: 'lavender',
  }));
}

export function planWeek(date: Date, state: StudyState): PlannedEvent[] {
  const monday = weekStart(date);
  return studyBlocksInRange(state, dateKey(monday), dateKey(addDays(monday, 6)));
}

export function studyProgress(sessions: StudySession[], now: Date, plannedMinutes: number) {
  const today = dateKey(now);
  const monday = dateKey(weekStart(now));
  const validSessions = sessions.filter(({ startedAt, minutes: duration }) =>
    Number.isFinite(startedAt) && startedAt <= now.getTime() && Number.isFinite(duration) && duration > 0,
  );
  const days = [...new Set(validSessions.map(({ startedAt }) => dateKey(new Date(startedAt))))].sort();
  let best = 0;
  let run = 0;
  let last = '';
  for (const day of days) {
    run = last && daysUntil(last, day) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    last = day;
  }
  const daysSinceLastActivity = last ? daysUntil(last, today) : Infinity;
  const streak = daysSinceLastActivity >= 0 && daysSinceLastActivity <= 1 ? run : 0;
  const hours = new Map<number, number>();
  let weeklyMinutes = 0;
  for (const session of validSessions) {
    const start = new Date(session.startedAt);
    const key = dateKey(start);
    if (key >= monday && key <= today) weeklyMinutes += session.minutes;
    const hour = start.getHours();
    hours.set(hour, (hours.get(hour) ?? 0) + session.minutes);
  }
  const bestHour = [...hours].sort(([hourA, totalA], [hourB, totalB]) => totalB - totalA || hourA - hourB)[0]?.[0];
  const compliance = plannedMinutes ? Math.min(100, Math.round(weeklyMinutes * 100 / plannedMinutes)) : null;
  return {
    streak, best, weeklyMinutes, lastActiveDate: last || null, compliance,
    bestHour: bestHour === undefined ? null : timeAt(bestHour * 60),
  };
}
