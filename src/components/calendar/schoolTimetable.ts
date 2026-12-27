import type { CalendarEvent } from '@/types';
import { readStoredValue } from '@/lib/storage';
import { dateKey, minutes } from './studyPlan';

export const schoolKinds = ['Clase', 'Jefatura', 'Estudio', 'Misa', 'Recreo', 'Almuerzo'] as const;
export type SchoolKind = typeof schoolKinds[number];

export interface SchoolBlock {
  id: string;
  title: string;
  kind: SchoolKind;
  start: string;
  end: string;
  room?: string;
}

export interface SchoolSchedule {
  days: SchoolBlock[][];
}

export interface CourseTimetables {
  currentCourseId: string | null;
  byCourse: Partial<Record<string, SchoolSchedule>>;
  importedPrevious?: boolean;
}

const template: [SchoolKind, string, string, string][] = [
  ['Jefatura', 'Jefatura', '08:20', '08:30'],
  ['Clase', 'Bloque 1', '08:30', '09:10'],
  ['Clase', 'Bloque 2', '09:10', '09:50'],
  ['Estudio', 'Hora de estudio', '09:50', '10:20'],
  ['Recreo', 'Recreo', '10:20', '10:40'],
  ['Clase', 'Bloque 3', '10:40', '11:20'],
  ['Clase', 'Bloque 4', '11:20', '12:00'],
  ['Recreo', 'Recreo', '12:00', '12:10'],
  ['Clase', 'Bloque 5', '12:10', '12:50'],
  ['Clase', 'Bloque 6', '12:50', '13:30'],
  ['Almuerzo', 'Almuerzo', '13:30', '14:20'],
  ['Clase', 'Bloque 7', '14:20', '15:00'],
  ['Clase', 'Bloque 8', '15:00', '15:40'],
];

const legacyScheduleKey = 'claudelendario-school-schedule-v1';
export const courseTimetablesKey = 'claudelendario-school-timetables-v1';
export const initialSchoolSchedule: SchoolSchedule = {
  days: Array.from({ length: 5 }, () => template.map(([kind, title, start, end], index) => ({
    id: 'template-' + index, kind, title, start, end,
  }))),
};

export function loadCourseTimetables() {
  return readStoredValue<CourseTimetables>(courseTimetablesKey, { currentCourseId: null, byCourse: {} });
}

export function loadPreviousSchoolSchedule(): SchoolSchedule | null {
  const previous = readStoredValue<SchoolSchedule | null>(legacyScheduleKey, null);
  return previous?.days?.length === 5 ? { days: previous.days } : null;
}

export function currentSchoolSchedule(): SchoolSchedule | null {
  const { currentCourseId, byCourse } = loadCourseTimetables();
  return currentCourseId === null ? null : byCourse[currentCourseId] ?? initialSchoolSchedule;
}

export function checkSchoolBlock(day: SchoolBlock[], block: SchoolBlock) {
  if (!block.title.trim()) return 'Escribe un nombre para el bloque.';
  if (!block.start || !block.end || block.end <= block.start) return 'La hora de fin debe ser posterior al inicio.';
  const overlap = day.find((item) => item.id !== block.id && block.start < item.end && item.start < block.end);
  return overlap ? 'Se solapa con «' + overlap.title + '» (' + overlap.start + '–' + overlap.end + ').' : '';
}

export function schoolWeekday(date: Date) {
  return (date.getDay() + 6) % 7;
}

const colors: Record<SchoolKind, CalendarEvent['color']> = {
  Clase: 'blue', Jefatura: 'lavender', Estudio: 'mint', Misa: 'lavender', Recreo: 'yellow', Almuerzo: 'yellow',
};

export function schoolEvents(schedule: SchoolSchedule | null, dates: Date[]) {
  if (!schedule) return [];
  return dates.flatMap((day) => {
    const weekday = schoolWeekday(day);
    const date = dateKey(day);
    return (schedule.days[weekday] ?? []).map((block) => {
      const event: CalendarEvent = {
        id: 'school:' + date + ':' + block.id,
        title: block.title,
        date,
        start: block.start,
        end: block.end,
        location: block.room,
        category: block.kind === 'Clase' || block.kind === 'Jefatura' ? 'Clases' : 'Personal',
        color: colors[block.kind],
      };
      return event;
    });
  });
}

export function newSchoolBlock(day: SchoolBlock[]): SchoolBlock {
  const last = day.reduce((end, item) => Math.max(end, minutes(item.end)), 8 * 60 + 30);
  const start = last <= 23 * 60 + 19 ? last : 8 * 60 + 30;
  const timeAt = (time: number) => [Math.floor(time / 60), time % 60].map((part) => String(part).padStart(2, '0')).join(':');
  return { id: crypto.randomUUID(), title: '', kind: 'Clase', start: timeAt(start), end: timeAt(start + 40) };
}
