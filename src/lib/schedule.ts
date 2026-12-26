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
export const activityTypes = ['Cátedra', 'Ayudantía', 'Laboratorio', 'Taller', 'Otro'] as const;
export type ScheduleActivity = (typeof activityTypes)[number];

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
  source?: { semester: string; offered: number | null; available: number | null };
}

export interface ScheduleCourse {
  code: string;
  name: string;
  sections: ScheduleSection[];
}

export interface ScheduleFilters {
  noOverlap: boolean;
  freeDays: ScheduleDay[];
  avoidedModules: ScheduleModule[];
  freeLunch: boolean;
  campus: string;
  professor: string;
  professorCourse: string;
}

export const defaultScheduleFilters: ScheduleFilters = {
  noOverlap: true, freeDays: [], avoidedModules: [], freeLunch: true, campus: '', professor: '', professorCourse: '',
};

const colors: CalendarEvent['color'][] = ['blue', 'mint', 'lavender', 'coral', 'yellow'];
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
  color: CalendarEvent['color'];
  blocks: (ScheduleBlock & { type: ScheduleActivity; room: string })[];
}

function slotBit({ day, module }: ScheduleBlock) {
  const index = ucDays.findIndex((item) => item.code === day) * ucModules.length + ucModules.findIndex((item) => item.code === module);
  return 1n << BigInt(index);
}

export function scheduleCombinations(courses: ScheduleCourse[], filters: ScheduleFilters) {
  const allowed = courses.map((course, index) => course.sections.flatMap((section) => {
    if (section.needsScheduleReview) return [];
    if (filters.campus && comparable(section.campus) !== comparable(filters.campus)) return [];
    if (filters.professor.trim() && (!filters.professorCourse || filters.professorCourse === course.code) &&
        !comparable(section.professor).includes(comparable(filters.professor))) return [];
    let mask = 0n;
    const blocks: SelectedSection['blocks'] = [];
    for (const meeting of section.meetings) {
      const slots = parseUcModules(meeting.modules);
      if (!slots) return [];
      for (const slot of slots) {
        if (filters.freeDays.includes(slot.day) || filters.avoidedModules.includes(slot.module) ||
            (filters.freeLunch && slot.module === 'ALM')) return [];
        const bit = slotBit(slot);
        if (filters.noOverlap && (mask & bit) !== 0n) return [];
        mask |= bit;
        blocks.push({ ...slot, type: meeting.type, room: meeting.room });
      }
    }
    if (!blocks.length) return [];
    const choice: SelectedSection = { course, section, color: colors[index % colors.length], blocks };
    return [{ choice, mask: filters.noOverlap ? mask : 0n }];
  }));

  const suffix = Array<bigint>(allowed.length + 1).fill(0n);
  const memo = allowed.map(() => new Map<bigint, bigint>());
  for (let index = allowed.length - 1; index >= 0; index--) {
    suffix[index] = allowed[index].reduce((mask, section) => mask | section.mask, suffix[index + 1]);
  }
  const count = (index: number, occupied: bigint): bigint => {
    if (index === allowed.length) return 1n;
    const relevant = occupied & suffix[index];
    const saved = memo[index].get(relevant);
    if (saved !== undefined) return saved;
    let total = 0n;
    for (const section of allowed[index]) {
      if ((relevant & section.mask) === 0n) total += count(index + 1, relevant | section.mask);
    }
    memo[index].set(relevant, total);
    return total;
  };

  const total = courses.length && allowed.every((sections) => sections.length) ? count(0, 0n) : 0n;
  return {
    total,
    unavailable: courses.filter((_, index) => !allowed[index].length).map(({ code }) => code),
    optionAt(position: bigint): SelectedSection[] {
      if (position < 0n || position >= total) return [];
      const selection: SelectedSection[] = [];
      let occupied = 0n;
      let remaining = position;
      for (const [index, sections] of allowed.entries()) {
        for (const section of sections) {
          if ((occupied & section.mask) !== 0n) continue;
          const combinations = count(index + 1, occupied | section.mask);
          if (remaining >= combinations) {
            remaining -= combinations;
            continue;
          }
          selection.push(section.choice);
          occupied |= section.mask;
          break;
        }
      }
      return selection;
    },
  };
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

export function scheduleEvents(selection: SelectedSection[], from: string, to: string): CalendarEvent[] {
  const first = readDate(from);
  const last = readDate(to);
  if (!first || !last || first > last) throw new Error('Elige un intervalo con fecha de término igual o posterior al inicio.');
  const events: CalendarEvent[] = [];
  const dayLength = 86_400_000;
  for (const { course, section, color, blocks } of selection) {
    for (const [index, block] of blocks.entries()) {
      const day = ucDays.findIndex((item) => item.code === block.day) + 1;
      const module = ucModules.find((item) => item.code === block.module);
      if (!module) continue;
      const offset = (day - first.getUTCDay() + 7) % 7;
      for (let time = first.getTime() + offset * dayLength; time <= last.getTime(); time += 7 * dayLength) {
        const date = new Date(time).toISOString().slice(0, 10);
        events.push({
          id: scheduleEventPrefix + [date, course.code, section.nrc, index].join(':'),
          title: course.code + ' · ' + block.type,
          date,
          start: module.start,
          end: module.end,
          location: block.room || undefined,
          category: 'Clases',
          color,
        });
      }
    }
  }
  return events.sort((left, right) => left.date.localeCompare(right.date) || left.start.localeCompare(right.start));
}

export function replaceScheduleEvents(current: CalendarEvent[], incoming: CalendarEvent[], from: string, to: string) {
  return [...current.filter((event) => !event.id.startsWith(scheduleEventPrefix) || event.date < from || event.date > to), ...incoming];
}
