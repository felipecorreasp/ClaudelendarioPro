import { chileanNationalHolidays } from '@/lib/chileanHolidays';
import type { CalendarEvent } from '@/types';

export const ucDays = [
  { code: 'L', name: 'Lunes' }, { code: 'M', name: 'Martes' }, { code: 'W', name: 'Miércoles' },
  { code: 'J', name: 'Jueves' }, { code: 'V', name: 'Viernes' }, { code: 'S', name: 'Sábado' },
] as const;

export const ucModules = [
  { code: '1', start: '08:20', end: '09:30' },
  { code: '2', start: '09:40', end: '10:50' },
  { code: '3', start: '11:00', end: '12:10' },
  { code: '4', start: '12:20', end: '13:30' },
  { code: 'ALM', start: '13:30', end: '14:50' },
  { code: '5', start: '14:50', end: '16:00' },
  { code: '6', start: '16:10', end: '17:20' },
  { code: '7', start: '17:30', end: '18:40' },
  { code: '8', start: '18:50', end: '20:00' },
  { code: '9', start: '20:10', end: '21:20' },
] as const;

export type ScheduleDay = (typeof ucDays)[number]['code'];
export type ScheduleModule = (typeof ucModules)[number]['code'];
export const overlapActivities = ['Cátedra', 'Ayudantía', 'Laboratorio', 'Taller'] as const;
export const activityTypes = ['Cátedra', 'Ayudantía', 'Laboratorio', 'Terreno', 'Taller', 'Práctica', 'Tesis', 'Otro'] as const;
export type ScheduleActivity = (typeof activityTypes)[number];
export type OverlapActivity = (typeof overlapActivities)[number];

export const activityPalette = {
  Cátedra: { hex: '#fbc575', calendarColor: 'yellow' },
  Ayudantía: { hex: '#99cc99', calendarColor: 'mint' },
  Laboratorio: { hex: '#b3d4f5', calendarColor: 'blue' },
  Terreno: { hex: '#ffccff', calendarColor: 'lavender' },
  Taller: { hex: '#c7c2f8', calendarColor: 'lavender' },
  Práctica: { hex: '#cccc99', calendarColor: 'yellow' },
  Tesis: { hex: '#b2efef', calendarColor: 'mint' },
  Otro: { hex: '#ff9999', calendarColor: 'coral' },
} as const satisfies Record<ScheduleActivity, { hex: string; calendarColor: CalendarEvent['color'] }>;

export interface ScheduleBlock {
  day: ScheduleDay;
  module: ScheduleModule;
}

export interface ScheduleMeeting {
  type: ScheduleActivity;
  modules: string;
  room: string;
}

export interface ScheduleSection {
  nrc: string;
  number: string;
  professor: string;
  campus: string;
  credits: number;
  meetings: ScheduleMeeting[];
  needsScheduleReview?: boolean;
  excluded?: boolean;
  source?: { semester: string; offered: number | null; available: number | null };
}

export interface ScheduleCourse {
  code: string;
  name: string;
  sections: ScheduleSection[];
  fixedNrc?: string;
}

export interface ScheduleFilters {
  allowedOverlaps: OverlapActivity[];
  freeDays: ScheduleDay[];
  avoidedModules: ScheduleModule[];
  freeLunch: boolean;
  campus: string;
  professor: string;
  professorCourse: string;
}

export const defaultScheduleFilters: ScheduleFilters = {
  allowedOverlaps: [], freeDays: [], avoidedModules: [], freeLunch: true, campus: '', professor: '', professorCourse: '',
};

export function restoreScheduleFilters(saved: Partial<ScheduleFilters> & { noOverlap?: boolean }): ScheduleFilters {
  const { campus, professor, professorCourse, freeDays, avoidedModules, freeLunch, allowedOverlaps, noOverlap } =
    { ...defaultScheduleFilters, ...saved };
  return {
    campus, professor, professorCourse, freeDays, avoidedModules, freeLunch,
    allowedOverlaps: saved.allowedOverlaps ?? (noOverlap === false ? [...overlapActivities] : allowedOverlaps),
  };
}

export const normalizeCourseCode = (code: string) => code.trim().toUpperCase();
const comparable = (input: string) => input.normalize('NFD').replace(/\p{Diacritic}/gu, '').trim().toLowerCase();

export function parseUcModules(text: string): ScheduleBlock[] | null {
  const entries = text.trim().toUpperCase().split(/[;\n]+|,\s*(?=[LMWJVS]\s*[-:])/);
  const blocks = new Map<string, ScheduleBlock>();
  for (const entry of entries) {
    const match = entry.trim().match(/^([LMWJVS](?:\s*-\s*[LMWJVS])*)\s*:\s*(.+)$/);
    if (!match) return null;
    const days = match[1].split(/\s*-\s*/) as ScheduleDay[];
    const modules = match[2].replace(/\s*-\s*/g, '-').split(/\s*,\s*|\s+/);
    for (const token of modules) {
      const range = token.match(/^([1-9])-([1-9])$/);
      if (range && Number(range[2]) < Number(range[1])) return null;
      const normalized = range
        ? Array.from({ length: Number(range[2]) - Number(range[1]) + 1 }, (_, offset) => String(Number(range[1]) + offset))
        : [token === 'ALMUERZO' ? 'ALM' : token];
      for (const module of normalized) {
        if (!ucModules.some((item) => item.code === module)) return null;
        for (const day of days) blocks.set(day + module, { day, module: module as ScheduleModule });
      }
    }
  }
  return blocks.size ? [...blocks.values()] : null;
}

export interface SelectedSection {
  course: ScheduleCourse;
  section: ScheduleSection;
  blocks: (ScheduleBlock & { type: ScheduleActivity; room: string })[];
}

function slotBit({ day, module }: ScheduleBlock) {
  const index = ucDays.findIndex((item) => item.code === day) * ucModules.length + ucModules.findIndex((item) => item.code === module);
  return 1n << BigInt(index);
}

export const scheduleOptionLimit = 300;

export interface ScheduleOptions {
  selections: SelectedSection[][];
  unavailable: { code: string; reasons: string[] }[];
  limit: 'options' | 'work' | null;
}

export async function scheduleCombinations(courses: ScheduleCourse[], filters: ScheduleFilters, signal: AbortSignal): Promise<ScheduleOptions> {
  const allowedOverlaps = new Set<ScheduleActivity>(filters.allowedOverlaps);
  const unavailable: ScheduleOptions['unavailable'] = [];
  const selections: SelectedSection[][] = [];
  const choices = courses.map((course, index) => {
    const reasons = new Set<string>();
    const reject = (reason: string): [] => { reasons.add(reason); return []; };
    const active = course.sections.filter((section) => !section.excluded && (!course.fixedNrc || section.nrc === course.fixedNrc));
    const allowed = active.flatMap((section) => {
      if (section.needsScheduleReview) return reject('horario incompleto');
      if (filters.campus && comparable(section.campus) !== comparable(filters.campus)) return reject('filtro de campus');
      if (filters.professor.trim() && (!filters.professorCourse || filters.professorCourse === course.code) &&
          !comparable(section.professor).includes(comparable(filters.professor))) return reject('filtro de profesor');
      let mask = 0n;
      let requiredMask = 0n;
      const blocks: SelectedSection['blocks'] = [];
      for (const meeting of section.meetings) {
        const required = !allowedOverlaps.has(meeting.type);
        const slots = parseUcModules(meeting.modules);
        if (!slots) return reject('horario incompleto');
        for (const slot of slots) {
          if (filters.freeDays.includes(slot.day)) return reject('días libres');
          if (filters.avoidedModules.includes(slot.module)) return reject('módulos evitados');
          if (filters.freeLunch && slot.module === 'ALM') return reject('almuerzo libre');
          const bit = slotBit(slot);
          if (((required ? mask : requiredMask) & bit) !== 0n) return reject('tope no permitido dentro de la sección');
          mask |= bit;
          if (required) requiredMask |= bit;
          blocks.push({ ...slot, type: meeting.type, room: meeting.room });
        }
      }
      if (!blocks.length) return reject('horario incompleto');
      const choice: SelectedSection = { course, section, blocks };
      return [{ choice, index, mask, requiredMask }];
    });
    if (!allowed.length) unavailable.push({
      code: course.code,
      reasons: active.length ? [...reasons] : ['sin secciones activas'],
    });
    return allowed;
  });

  if (!courses.length || unavailable.length) return { selections, unavailable, limit: null };

  choices.sort((left, right) => left.length - right.length);
  const path: typeof choices[number][number][] = [];
  const occupied = [0n];
  const requiredOccupied = [0n];
  const positions = [0];
  let depth = 0;
  for (let step = 1; depth >= 0; step++) {
    if (step > 250_000) return { selections, unavailable, limit: 'work' };
    if (step % 512 === 0) {
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
      signal.throwIfAborted();
    }
    const candidate = choices[depth][positions[depth]++];
    if (!candidate) { depth--; continue; }
    if (((occupied[depth] & candidate.requiredMask) | (requiredOccupied[depth] & candidate.mask)) !== 0n) continue;
    path[depth] = candidate;
    if (depth === choices.length - 1) {
      if (selections.length === scheduleOptionLimit) return { selections, unavailable, limit: 'options' };
      selections.push([...path].sort((left, right) => left.index - right.index).map(({ choice }) => choice));
    } else {
      occupied[depth + 1] = occupied[depth] | candidate.mask;
      requiredOccupied[depth + 1] = requiredOccupied[depth] | candidate.requiredMask;
      positions[++depth] = 0;
    }
  }
  return { selections, unavailable, limit: null };
}

export function scheduleDateKey(date: Date) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((part) => String(part).padStart(2, '0')).join('-');
}

function readDate(date: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const parsed = new Date(date + 'T00:00:00Z');
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().startsWith(date + 'T') ? parsed : null;
}

export const scheduleEventPrefix = 'uc-schedule:';

export function scheduleEventActivity(event: Pick<CalendarEvent, 'id' | 'title'>): ScheduleActivity | undefined {
  if (!event.id.startsWith(scheduleEventPrefix)) return undefined;
  const separator = ' · ';
  const labelStart = event.title.lastIndexOf(separator);
  if (labelStart < 0) return undefined;
  return activityTypes.find((type) => type === event.title.slice(labelStart + separator.length));
}

export function scheduleEvents(selection: SelectedSection[], from: string, to: string): CalendarEvent[] {
  return projectScheduleEvents(selection, from, to).events;
}

export function projectScheduleEvents(selection: SelectedSection[], from: string, to: string) {
  const first = readDate(from);
  const last = readDate(to);
  if (!first || !last || first > last) throw new Error('Elige un intervalo con fecha de término igual o posterior al inicio.');
  const events: CalendarEvent[] = [];
  const skippedHolidays = new Map<string, string>();
  const holidaysByYear = new Map<number, Map<string, string>>();
  const dayLength = 86_400_000;
  for (const { course, section, blocks } of selection) {
    for (const [index, block] of blocks.entries()) {
      const day = ucDays.findIndex((item) => item.code === block.day) + 1;
      const module = ucModules.find((item) => item.code === block.module);
      if (!module) continue;
      const offset = (day - first.getUTCDay() + 7) % 7;
      for (let time = first.getTime() + offset * dayLength; time <= last.getTime(); time += 7 * dayLength) {
        const occurrence = new Date(time);
        const year = occurrence.getUTCFullYear();
        let holidays = holidaysByYear.get(year);
        if (!holidays) {
          holidays = chileanNationalHolidays(year);
          holidaysByYear.set(year, holidays);
        }
        const date = occurrence.toISOString().slice(0, 10);
        const holiday = holidays.get(date);
        if (holiday) {
          skippedHolidays.set(date, holiday);
          continue;
        }
        events.push({
          id: scheduleEventPrefix + [date, course.code, section.nrc, index].join(':'),
          title: course.code + ' · ' + block.type,
          date,
          start: module.start,
          end: module.end,
          location: block.room || undefined,
          category: 'Clases',
          color: activityPalette[block.type].calendarColor,
        });
      }
    }
  }
  events.sort((left, right) => left.date.localeCompare(right.date) || left.start.localeCompare(right.start));
  return { events, skippedHolidays: [...skippedHolidays].sort(([left], [right]) => left.localeCompare(right)) };
}

export function replaceScheduleEvents(current: CalendarEvent[], incoming: CalendarEvent[], from: string, to: string) {
  return [...current.filter((event) => !event.id.startsWith(scheduleEventPrefix) || event.date < from || event.date > to), ...incoming];
}
