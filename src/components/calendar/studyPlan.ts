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
}

export type PlannedEvent = CalendarEvent & { kind: 'study' | 'fixed' };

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

export function fixedEvents(day: Date, blocks: FixedBlock[]): PlannedEvent[] {
  const date = dateKey(day);
  const weekday = (day.getDay() + 6) % 7;
  return blocks.filter((block) => block.weekday === weekday).map(({ id, title, start, end }) => ({
    id: 'fixed:' + id + ':' + date, date, title, start, end, kind: 'fixed',
    location: 'Bloque fijo', category: 'Personal', color: 'lavender',
  }));
}

export function planWeek(date: Date, today: string, state: StudyState, existing: CalendarEvent[]): PlannedEvent[] {
  const { settings, fixedBlocks, tasks, tiredDays } = state;
  const monday = weekStart(date);
  const start = minutes(settings.start);
  const end = minutes(settings.end);
  const pending = tasks.filter((task) => !task.done)
    .sort((a, b) => a.due.localeCompare(b.due)).map((task) => ({ ...task, remaining: task.minutes }));
  const assessments = upcomingAssessments(existing, dateKey(monday));
  const priorities = settings.priorities.split(',').map((title) => title.trim()).filter(Boolean);
  const output: PlannedEvent[] = [];
  let taskIndex = 0;
  let priorityIndex = 0;

  for (let weekday = 0; weekday < 7; weekday++) {
    const day = addDays(monday, weekday);
    const key = dateKey(day);
    const fixed = fixedEvents(day, fixedBlocks);
    if (settings.freeDays.includes(weekday)) continue;
    const blocks = [...existing.filter((event) => event.date === key), ...fixed]
      .map((event) => ({ start: minutes(event.start), end: Math.max(minutes(event.start) + 1, minutes(event.end)) }))
      .filter((event) => event.start < end && event.end > start).sort((a, b) => a.start - b.start);
    let remaining = dailyMinutes[settings.intensity];
    if (tiredDays.includes(key)) remaining = Math.ceil(remaining / 10) * 5;
    const nextAssessment = assessments.find((item) => item.date >= key);
    let cursor = start;

    for (const busy of [...blocks, { start: end, end }]) {
      const boundary = Math.min(busy.start, end);
      while (remaining > 0 && boundary - cursor >= 5) {
        const task = key >= today ? pending[taskIndex] : undefined;
        const duration = Math.min(25, remaining, boundary - cursor, task?.remaining ?? Infinity);
        const topic = task?.title ?? (priorities.length ? priorities[priorityIndex++ % priorities.length] : nextAssessment?.title);
        const begins = timeAt(cursor);
        output.push({
          id: 'study:' + key + ':' + begins, date: key, title: topic ? 'Estudio · ' + topic : 'Bloque de estudio',
          start: begins, end: timeAt(cursor + duration), kind: 'study', category: 'Personal', color: 'mint',
        });
        if (task) {
          task.remaining -= duration;
          if (task.remaining === 0) taskIndex++;
        }
        remaining -= duration;
        cursor += duration + 5;
      }
      cursor = Math.max(cursor, busy.end);
      if (!remaining || cursor >= end) break;
    }
  }
  return output;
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
