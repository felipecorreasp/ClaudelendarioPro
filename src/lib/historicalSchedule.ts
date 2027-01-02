import { normalizeCourseCode, parseUcModules, ucDays, ucModules } from './schedule';
import type { ScheduleBlock } from './schedule';

export type SemesterParity = '1' | '2';
export type ConflictClass = 'libre' | 'parcial' | 'solo_ayudantia' | 'inevitable';
export const historicalWarningLevels = ['inevitable', 'solo_ayudantia', 'parcial'] as const;

interface HistoricalSection {
  nrc: string;
  seccion: string;
  campus: string;
  horarioIncompleto: boolean;
  modulos: readonly { tipo: string; modulos: string }[];
}

export interface HistoricalSemester {
  semestre: string;
  cursos: readonly { sigla: string; secciones: readonly HistoricalSection[] }[];
}

type SectionLabel = Pick<HistoricalSection, 'nrc' | 'seccion' | 'campus'>;
type ConflictSlot = ScheduleBlock & { tipos: readonly string[] };
interface ConflictExample {
  a: SectionLabel;
  b: SectionLabel;
  bloques: ConflictSlot[];
}

interface SemesterResult {
  semestre: string;
  clasificacion: ConflictClass;
  combinacionesTotales: number;
  combinacionesLibres: number;
  libresSinAyudantia: number;
  frecuenciaTipos: Record<string, number>;
  ejemplos: ConflictExample[];
  ejemplosSinAyudantia: ConflictExample[];
}

export interface HistoricalPair {
  ramos: readonly [string, string];
  paridad: SemesterParity;
  resultados: SemesterResult[];
  semestresSinDatos: string[];
  combinacionesNoEvaluables: number;
}

export function semesterParity(semester: string): SemesterParity | null {
  const match = /^\d{4}-([12])$/.exec(semester);
  return match ? match[1] as SemesterParity : null;
}

const activityCodes = new Map(Object.entries({
  catedra: 'CLAS', clase: 'CLAS', ayudantia: 'AYU', laboratorio: 'LAB', taller: 'TAL',
  terreno: 'TER', practica: 'PRA', tesis: 'TES',
}));

export function historicalActivityCode(type: string) {
  const key = type.normalize('NFD').replace(/\p{Diacritic}/gu, '').trim().toLowerCase();
  return activityCodes.get(key) ?? (key.toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'OTRO');
}

export function conflictType(a: string, b: string): string {
  return orderedConflictType(historicalActivityCode(a), historicalActivityCode(b));
}

function orderedConflictType(a: string, b: string) {
  // Preserve the displayed CLAS–AYU convention. All other pairs sort by code.
  return a === 'CLAS' || (b !== 'CLAS' && a <= b) ? `${a}-${b}` : `${b}-${a}`;
}

const includesAyudantia = (type: string) => type.split('-').includes('AYU');
const slots = ucDays.flatMap(({ code: day }) => ucModules.map(({ code: module }) => ({ day, module })));
const slotIndex = new Map(slots.map(({ day, module }, index) => [day + module, index]));
const slotBits = slots.map((_, index) => 1n << BigInt(index));
const exampleLimit = 5;

interface PreparedSection {
  label: SectionLabel;
  slots: Map<number, Set<string>>;
  occupied: bigint;
  required: bigint;
}

function prepareSection(section: HistoricalSection): PreparedSection | null {
  if (section.horarioIncompleto || !section.modulos.length) return null;
  const prepared: PreparedSection = {
    label: { nrc: section.nrc, seccion: section.seccion, campus: section.campus },
    slots: new Map(), occupied: 0n, required: 0n,
  };
  for (const meeting of section.modulos) {
    const blocks = parseUcModules(meeting.modulos);
    if (!blocks) return null;
    const type = historicalActivityCode(meeting.tipo);
    for (const { day, module } of blocks) {
      const index = slotIndex.get(day + module)!;
      const types = prepared.slots.get(index) ?? new Set<string>();
      types.add(type);
      prepared.slots.set(index, types);
      prepared.occupied |= slotBits[index];
      if (type !== 'AYU') prepared.required |= slotBits[index];
    }
  }
  return prepared;
}

function classify(totals: number, free: number, withoutAyudantia: number): ConflictClass {
  if (free === totals) return 'libre';
  if (free > 0) return 'parcial';
  return withoutAyudantia > 0 ? 'solo_ayudantia' : 'inevitable';
}

function evaluateSemester(semestre: string, left: PreparedSection[], right: PreparedSection[]): SemesterResult {
  const combinacionesTotales = left.length * right.length;
  let combinacionesLibres = 0;
  let libresSinAyudantia = 0;
  const frecuenciaTipos: Record<string, number> = {};
  const ejemplos: ConflictExample[] = [];
  const ejemplosSinAyudantia: ConflictExample[] = [];

  for (const a of left) for (const b of right) {
    const overlap = a.occupied & b.occupied;
    if (!overlap) { combinacionesLibres++; libresSinAyudantia++; continue; }
    const requiredOverlap = a.required & b.required;
    if (!requiredOverlap) libresSinAyudantia++;
    const collect = ejemplos.length < exampleLimit;
    const collectRequired = Boolean(requiredOverlap) && ejemplosSinAyudantia.length < exampleLimit;
    const typesInCombination = new Set<string>();
    const bloques: ConflictSlot[] = [];
    const requiredBlocks: ConflictSlot[] = [];
    for (const [index, typesA] of a.slots) {
      if (!(overlap & slotBits[index])) continue;
      const typesAtSlot = new Set<string>();
      for (const typeA of typesA) for (const typeB of b.slots.get(index)!) {
        const pair = orderedConflictType(typeA, typeB);
        typesInCombination.add(pair);
        if (collect || collectRequired) typesAtSlot.add(pair);
      }
      if (collect) bloques.push({ ...slots[index], tipos: [...typesAtSlot].sort() });
      if (collectRequired && (requiredOverlap & slotBits[index])) {
        requiredBlocks.push({ ...slots[index], tipos: [...typesAtSlot].filter((type) => !includesAyudantia(type)).sort() });
      }
    }
    for (const type of typesInCombination) frecuenciaTipos[type] = (frecuenciaTipos[type] ?? 0) + 1;
    if (collect) ejemplos.push({ a: a.label, b: b.label, bloques });
    if (collectRequired) ejemplosSinAyudantia.push({ a: a.label, b: b.label, bloques: requiredBlocks });
  }

  return { semestre, clasificacion: classify(combinacionesTotales, combinacionesLibres, libresSinAyudantia),
    combinacionesTotales, combinacionesLibres, libresSinAyudantia, frecuenciaTipos, ejemplos, ejemplosSinAyudantia };
}

export function* analyzeHistoricalPairs(semester: string, courseCodes: readonly string[], catalogs: readonly HistoricalSemester[]): Generator<HistoricalPair> {
  const paridad = semesterParity(semester);
  if (!paridad) return;
  const codes = [...new Set(courseCodes.map(normalizeCourseCode).filter(Boolean))].sort();
  const wanted = new Set(codes);
  const available = new Map(catalogs.filter((catalog) => semesterParity(catalog.semestre) === paridad)
    .map((catalog) => [catalog.semestre, catalog]));
  const terms = [...available.values()].sort((a, b) => a.semestre.localeCompare(b.semestre)).map((catalog) => ({
    semestre: catalog.semestre,
    courses: new Map(catalog.cursos.filter((course) => wanted.has(normalizeCourseCode(course.sigla))).map((course) => {
      const sections = [...new Map(course.secciones.map((section) => [section.nrc, section])).values()];
      return [normalizeCourseCode(course.sigla), {
        count: sections.length, complete: sections.map(prepareSection).filter((section) => section !== null),
      }];
    })),
  }));
  for (const [index, a] of codes.entries()) for (const b of codes.slice(index + 1)) {
    const pair: HistoricalPair = { ramos: [a, b], paridad, resultados: [], semestresSinDatos: [], combinacionesNoEvaluables: 0 };
    for (const { semestre, courses } of terms) {
      const left = courses.get(a);
      const right = courses.get(b);
      if (left && right) pair.combinacionesNoEvaluables += left.count * right.count - left.complete.length * right.complete.length;
      if (!left?.complete.length || !right?.complete.length) { pair.semestresSinDatos.push(semestre); continue; }
      pair.resultados.push(evaluateSemester(semestre, left.complete, right.complete));
    }
    yield pair;
  }
}

export interface HistoricalSummary extends HistoricalPair {
  n: number;
  semestresEvaluados: Pick<SemesterResult, 'semestre' | 'clasificacion' | 'combinacionesLibres' | 'combinacionesTotales'>[];
  conteos: Record<ConflictClass, number>;
  severidad: ConflictClass;
  combinacionesLibres: number;
  combinacionesTotales: number;
  frecuenciaTipos: { tipo: string; combinaciones: number; semestres: number }[];
  ultimoSemestre?: string;
  ejemplos: ConflictExample[];
}

export function summarizeHistoricalPair(pair: HistoricalPair, ignoreAyudantia = false): HistoricalSummary {
  const conteos: Record<ConflictClass, number> = { libre: 0, parcial: 0, solo_ayudantia: 0, inevitable: 0 };
  const tipos = new Map<string, { tipo: string; combinaciones: number; semestres: number }>();
  let combinacionesLibres = 0;
  let combinacionesTotales = 0;
  const semestresEvaluados = pair.resultados.map((result) => {
    const libres = ignoreAyudantia ? result.libresSinAyudantia : result.combinacionesLibres;
    const clasificacion = ignoreAyudantia ? classify(result.combinacionesTotales, libres, libres) : result.clasificacion;
    conteos[clasificacion]++;
    combinacionesLibres += libres;
    combinacionesTotales += result.combinacionesTotales;
    for (const [tipo, count] of Object.entries(result.frecuenciaTipos)) {
      if (ignoreAyudantia && includesAyudantia(tipo)) continue;
      const entry = tipos.get(tipo) ?? { tipo, combinaciones: 0, semestres: 0 };
      entry.combinaciones += count;
      entry.semestres++;
      tipos.set(tipo, entry);
    }
    return { semestre: result.semestre, clasificacion, combinacionesLibres: libres, combinacionesTotales: result.combinacionesTotales };
  });
  const ultimo = pair.resultados[pair.resultados.length - 1];
  const severidad = historicalWarningLevels.find((level) => conteos[level] > 0) ?? 'libre';
  return { ...pair, n: semestresEvaluados.length, semestresEvaluados, conteos, severidad,
    combinacionesLibres, combinacionesTotales,
    frecuenciaTipos: [...tipos.values()].sort((a, b) => b.combinaciones - a.combinaciones || a.tipo.localeCompare(b.tipo)),
    ultimoSemestre: ultimo?.semestre,
    ejemplos: (ignoreAyudantia ? ultimo?.ejemplosSinAyudantia : ultimo?.ejemplos) ?? [],
  };
}

export function historicalWarningMessage(summary: HistoricalSummary) {
  const { n, paridad, conteos, severidad, semestresEvaluados, frecuenciaTipos } = summary;
  const parityLabel = paridad === '1' ? 'primer' : 'segundo';
  if (!n) return `No hay datos suficientes para comparar este par en un ${parityLabel} semestre.`;
  const occurrence = n === 1 ? `En el único ${parityLabel} semestre evaluado (${semestresEvaluados[0].semestre})`
    : `En ${conteos[severidad]} de los ${n} ${paridad === '1' ? 'primeros' : 'segundos'} semestres evaluados`;
  const outcome = {
    inevitable: 'ninguna combinación evitó los topes entre bloques obligatorios',
    solo_ayudantia: 'solo se pudo evitar el tope al ignorar las ayudantías',
    parcial: 'hubo combinaciones libres y otras con tope',
    libre: 'todas las combinaciones evaluables estuvieron libres de topes',
  }[severidad];
  const mostFrequent = frecuenciaTipos.slice(0, 3).map(({ tipo }) => tipo.replace('-', '–'));
  return `${occurrence}, ${outcome}.` + (mostFrequent.length
    ? ` ${mostFrequent.length === 1 ? 'Tope más frecuente' : 'Topes más frecuentes'}: ${mostFrequent.join(', ')}.` : '');
}
