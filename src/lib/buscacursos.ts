import { activityTypes, parseUcModules } from '@/lib/schedule';
import type { ScheduleCourse } from '@/lib/schedule';

export const buscacursosApiUrl = import.meta.env.VITE_BUSCACURSOS_API_URL?.trim() ?? '';
export const localBuscaCursosTerm = '2026-3';

interface Vacancy {
  ofrecidas: number | null;
  disponibles: number | null;
}

interface OfficialSection {
  nrc: string;
  seccion: string;
  profesor: string;
  campus: string;
  creditos: number;
  vacantes: Vacancy;
  modulos: { tipo: string; modulos: string; sala: string }[];
  salas: string[];
  horarioIncompleto: boolean;
}

export interface OfficialCourse {
  semestre: string;
  sigla: string;
  nombre: string;
  secciones: OfficialSection[];
}

export const normalizeLookup = (text: string) =>
  text.normalize('NFD').replace(/\p{Diacritic}/gu, '').trim().toLowerCase();

export async function searchLocalCourses(query: string, signal: AbortSignal): Promise<OfficialCourse[]> {
  const { default: catalog } = await import('@/data/buscacursos/2026-3.json');
  signal.throwIfAborted();
  const words = normalizeLookup(query).split(/\s+/).filter(Boolean);
  const courses = new Map<string, OfficialCourse>();
  for (const { sigla, nombre, ...section } of catalog.secciones) {
    const course = courses.get(sigla) ?? { semestre: localBuscaCursosTerm, sigla, nombre, secciones: [] };
    course.secciones.push(section);
    courses.set(sigla, course);
  }
  return [...courses.values()].filter(({ sigla, nombre, secciones }) => {
    const text = normalizeLookup([sigla, nombre].join(' '));
    return secciones.some(({ nrc }) => words.every((word) => text.includes(word) || nrc === word));
  });
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const isCount = (value: unknown) => value === null || (typeof value === 'number' && Number.isInteger(value) && value >= 0);

function isSection(value: unknown): value is OfficialSection {
  return isRecord(value) &&
    typeof value.nrc === 'string' && /^\d+$/.test(value.nrc) &&
    typeof value.seccion === 'string' && typeof value.profesor === 'string' && typeof value.campus === 'string' &&
    typeof value.creditos === 'number' && isCount(value.creditos) &&
    isRecord(value.vacantes) && isCount(value.vacantes.ofrecidas) &&
    (value.vacantes.disponibles === null || Number.isInteger(value.vacantes.disponibles)) &&
    Array.isArray(value.modulos) && value.modulos.every((item: unknown) =>
      isRecord(item) && typeof item.tipo === 'string' && typeof item.modulos === 'string' && typeof item.sala === 'string') &&
    Array.isArray(value.salas) && value.salas.every((item: unknown) => typeof item === 'string') &&
    typeof value.horarioIncompleto === 'boolean';
}

export async function fetchOfficialCourses(semestre: string, sigla: string, signal: AbortSignal): Promise<OfficialCourse> {
  const url = new URL(buscacursosApiUrl, window.location.href);
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Configura una URL HTTP o HTTPS para el buscador.');
  url.searchParams.set('semestre', semestre);
  url.searchParams.set('sigla', sigla);

  const response = await fetch(url, { signal, headers: { Accept: 'application/json' } });
  const result: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = isRecord(result) && typeof result.detail === 'string' ? result.detail : '';
    throw new Error(detail || 'No se pudo completar la búsqueda (HTTP ' + response.status + ').');
  }
  if (!isRecord(result) || result.semestre !== semestre || result.sigla !== sigla || typeof result.nombre !== 'string' ||
      !Array.isArray(result.secciones) || !result.secciones.every(isSection)) {
    throw new Error('El endpoint devolvió datos en un formato inesperado.');
  }
  return { semestre, sigla, nombre: result.nombre, secciones: result.secciones };
}

export function canScheduleSection(section: OfficialSection) {
  return !section.horarioIncompleto && section.modulos.length > 0 &&
    section.modulos.every((meeting) => parseUcModules(meeting.modulos) !== null);
}

export function toScheduleCourse(course: OfficialCourse, section: OfficialSection): ScheduleCourse {
  const complete = canScheduleSection(section);
  const meetings = section.modulos.flatMap((meeting) => parseUcModules(meeting.modulos) ? [{
    type: activityTypes.find((type) => type === meeting.tipo) ?? 'Otro' as const,
    modules: meeting.modulos,
    room: meeting.sala,
  }] : []);
  // Keep known activities when the offer is partial, but require a manual review before combining it.
  return {
    code: course.sigla, name: course.nombre,
    sections: [{
      nrc: section.nrc, number: section.seccion, professor: section.profesor,
      campus: section.campus, credits: section.creditos, meetings,
      needsScheduleReview: !complete,
      source: { semester: course.semestre, offered: section.vacantes.ofrecidas, available: section.vacantes.disponibles },
    }],
  };
}
