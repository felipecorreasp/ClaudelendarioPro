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
  areaFg?: string;
  escuelas?: string[];
  formato?: string;
}

export interface OfficialCourse {
  semestre: string;
  sigla: string;
  nombre: string;
  secciones: OfficialSection[];
}

type LocalCatalog = { secciones: (OfficialSection & Pick<OfficialCourse, 'sigla' | 'nombre'>)[] };
const localCatalogs = import.meta.glob<LocalCatalog>('../data/buscacursos/*.json', { import: 'default' });
const catalogPath = (semester: string) => `../data/buscacursos/${semester}.json`;

export function hasLocalBuscaCursos(semester: string) {
  return Object.prototype.hasOwnProperty.call(localCatalogs, catalogPath(semester));
}

export function localBuscaCursosTerms() {
  return Object.keys(localCatalogs).flatMap((path) => /\/(\d{4}-[123])\.json$/.exec(path)?.[1] ?? []).sort();
}

export const normalizeLookup = (text: string) =>
  text.normalize('NFD').replace(/\p{Diacritic}/gu, '').trim().toLowerCase();

const loadedCatalogs = new Map<string, Promise<OfficialCourse[]>>();

async function readLocalCourses(semester: string): Promise<OfficialCourse[]> {
  const load = localCatalogs[catalogPath(semester)];
  if (!load) throw new Error('Este semestre no tiene catálogo local.');
  const catalog = await load();
  const courses = new Map<string, OfficialCourse>();
  for (const { sigla, nombre, ...section } of catalog.secciones) {
    const course = courses.get(sigla) ?? { semestre: semester, sigla, nombre, secciones: [] };
    course.secciones.push(section);
    courses.set(sigla, course);
  }
  return [...courses.values()];
}

export function loadLocalCourses(semester: string): Promise<OfficialCourse[]> {
  let courses = loadedCatalogs.get(semester);
  if (!courses) {
    courses = readLocalCourses(semester).catch((error: unknown) => {
      loadedCatalogs.delete(semester);
      throw error;
    });
    loadedCatalogs.set(semester, courses);
  }
  return courses;
}

export function filterLocalCourses(courses: OfficialCourse[], query: string): OfficialCourse[] {
  const alternatives = normalizeLookup(query).split(',').map((part) => part.trim().split(/\s+/).filter(Boolean)).filter((words) => words.length);
  if (!alternatives.length) return courses;
  return courses.filter(({ sigla, nombre, secciones }) => {
    const text = normalizeLookup([sigla, nombre].join(' '));
    return alternatives.some((words) => words.every((word) =>
      text.includes(word) || secciones.some(({ nrc }) => nrc === word)));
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
