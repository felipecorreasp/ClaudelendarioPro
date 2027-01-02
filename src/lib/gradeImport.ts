import { levels, nemLevels } from '@/lib/schoolGrades';
import type { Level, Period } from '@/lib/schoolGrades';
import { normalizeUniversityGrade } from '@/lib/universityGrades';

export type ImportKind = 'school' | 'university';
export type ImportMode = 'append' | 'replace';
export type Cell = string | number | boolean | null;

const commonFields = [
  { key: 'period', label: 'Semestre', aliases: ['semestre', 'periodo', 'term', 'semester'] },
  { key: 'evaluation', label: 'Evaluación', aliases: ['evaluacion', 'assessment', 'actividad', 'prueba', 'item'] },
  { key: 'grade', label: 'Nota', aliases: ['nota', 'calificacion', 'grade', 'nota final', 'puntaje', 'score'] },
] as const;
const schoolFields = [
  { key: 'level', label: 'Nivel', aliases: ['nivel', 'curso', 'ano escolar', 'grado', 'level'] },
  commonFields[0],
  { key: 'subject', label: 'Asignatura', aliases: ['asignatura', 'materia', 'ramo', 'subject'] },
  commonFields[1], commonFields[2],
  { key: 'removed', label: 'Eliminada', aliases: ['eliminada', 'eliminado', 'borrada', 'descartada', 'estado'] },
] as const;
const universityFields = [
  commonFields[0],
  { key: 'subject', label: 'Ramo', aliases: ['ramo', 'asignatura', 'materia', 'curso', 'course', 'subject'] },
  { key: 'code', label: 'Sigla', aliases: ['sigla', 'codigo', 'codigo ramo', 'code'] },
  { key: 'credits', label: 'Créditos', aliases: ['creditos', 'crd', 'credits', 'credito', 'cr'] },
  commonFields[1],
  { key: 'weight', label: 'Ponderación (%)', aliases: ['%', 'ponderacion', 'ponderacion %', 'ponderacion (%)', 'porcentaje', 'peso', 'weight'] },
  commonFields[2],
] as const;

type Field = (typeof schoolFields | typeof universityFields)[number]['key'];
export type Mapping = Partial<Record<Field, number>>;

export interface SheetData {
  name: string;
  rows: Cell[][];
}

export interface SheetSetup {
  header: number;
  mapping: Mapping;
  level: Level;
  schoolPeriod: Period;
  universityPeriod: string;
  admissionYear?: number;
  useOriginal: boolean;
  included: boolean;
}

export type GradeImportDefaults = Pick<SheetSetup, 'level' | 'schoolPeriod' | 'universityPeriod' | 'admissionYear'>;

interface ImportSource {
  sheet: string;
  row: number;
  subject: string;
  evaluation: string;
  grade: number | null;
}

export interface SchoolImport extends ImportSource {
  kind: 'school';
  level: Level;
  period: Period;
  removed: boolean;
}

export interface UniversityImport extends ImportSource {
  kind: 'university';
  period: string;
  code: string;
  credits: number | null;
  weight: number | null;
  recorded?: boolean;
  original?: boolean;
  bonus?: number;
}

export type ImportRow = SchoolImport | UniversityImport;
export interface ImportIssue { row: number; message: string }
export interface ParsedSheet { entries: ImportRow[]; errors: ImportIssue[] }

export const fieldsFor = (kind: ImportKind) => kind === 'school' ? schoolFields : universityFields;
export const cellText = (cell: Cell | undefined) => cell == null ? '' : String(cell).trim();
export const normalizeLabel = (value: string) => value
  .toLocaleLowerCase('es-CL').normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/[._]/g, ' ').replace(/\s+/g, ' ').trim();

export const universityImportKey = (row: UniversityImport) =>
  JSON.stringify([row.period, row.code || normalizeLabel(row.subject)]);

export function conflictingCredits(rows: ImportRow[]): string | null {
  const credits = new Map<string, number>();
  for (const row of rows) {
    if (row.kind !== 'university' || row.credits === null) continue;
    const key = universityImportKey(row);
    const previous = credits.get(key);
    if (previous !== undefined && previous !== row.credits) return row.subject + ' (' + row.period + ')';
    credits.set(key, row.credits);
  }
  return null;
}

export function schoolLevel(value: string): Level | undefined {
  const label = normalizeLabel(value);
  const found = label.match(/^(iv|iii|ii|i|[1-7])(?:[°ºo]|\s|$)/);
  if (!found) return undefined;
  if (/^\d$/.test(found[1])) {
    const grade = Number(found[1]);
    if (grade <= 4) return /\bbasic[oa]\b/.test(label) ? undefined : nemLevels[grade - 1];
    return /\bmedi[oa]\b/.test(label) ? undefined : levels[grade - 5];
  }
  const position = ['i', 'ii', 'iii', 'iv'].indexOf(found[1]);
  return /\bbasic[oa]\b/.test(label) ? undefined : nemLevels[position];
}

export function schoolPeriod(value: string): Period | undefined {
  const label = normalizeLabel(value);
  if (/\banual\b/.test(label)) return 'annual';
  if (/^(1|i|primer[oa]?)([°ºo]|\s|$)/.test(label) || /^sem(?:estre)?\s*1$/.test(label)) return 'firstSemester';
  if (/^(2|ii|segundo)([°ºo]|\s|$)/.test(label) || /^sem(?:estre)?\s*2$/.test(label)) return 'secondSemester';
  return undefined;
}

export function universityPeriod(value: string, admissionYear = 2025): string | undefined {
  const date = value.trim().match(/^(\d{4})\s*[-/]\s*([12])$/);
  if (date) return date[1] + '-' + date[2];
  const text = normalizeLabel(value);
  const ordinal = text.match(/^(\d{1,2})(?:[°ºo])?(?:\s*sem(?:estre)?)?$/) ?? text.match(/^sem(?:estre)?\s*(\d{1,2})$/);
  const number = Number(ordinal?.[1]);
  const year = admissionYear + Math.floor((number - 1) / 2);
  if (number >= 1 && year <= 9999) return year + '-' + (1 + (number - 1) % 2);
  return undefined;
}

function decimal(value: string): number | null {
  const text = value.trim().replace(',', '.');
  return /^\d+(?:\.\d+)?$/.test(text) && Number.isFinite(Number(text)) ? Number(text) : null;
}

function getMapping(kind: ImportKind, headers: Cell[]): Mapping {
  const normalized = headers.map((name) => normalizeLabel(cellText(name)));
  const mapping: Mapping = {};
  for (const field of fieldsFor(kind)) {
    const index = normalized.findIndex((name) => field.aliases.some((alias) => alias === name));
    if (index >= 0) mapping[field.key] = index;
  }
  return mapping;
}

export function hasOriginalLayout(kind: ImportKind, rows: Cell[][]) {
  if (kind === 'school') {
    return normalizeLabel(cellText(rows[1]?.[0])) === 'primer semestre' && [0, 18, 37, 56].every((index) => schoolLevel(cellText(rows[index]?.[0])));
  }
  return normalizeLabel(cellText(rows[10]?.[0])) === 'evaluacion'
    && normalizeLabel(cellText(rows[7]?.[3])).startsWith('creditos')
    && normalizeLabel(cellText(rows[0]?.[10])) === 'resumen cursos';
}

export function setupSheet(kind: ImportKind, sheet: SheetData, defaults: GradeImportDefaults): SheetSetup {
  let header = Math.max(0, sheet.rows.findIndex((row) => row.some((value) => cellText(value))));
  let score = 0;
  for (const [index, row] of sheet.rows.slice(0, 30).entries()) {
    const mapping = getMapping(kind, row);
    const rank = Object.keys(mapping).length + (mapping.subject !== undefined ? 3 : 0) + (mapping.grade !== undefined ? 3 : 0);
    if (rank > score) { header = index; score = rank; }
  }
  const mapping = getMapping(kind, sheet.rows[header] ?? []);
  const original = hasOriginalLayout(kind, sheet.rows);
  const inferredLevel = kind === 'school' && !/sem/i.test(sheet.name) ? schoolLevel(sheet.name) : undefined;
  const inferredPeriod = kind === 'school' && !inferredLevel ? schoolPeriod(sheet.name) : undefined;
  return {
    header, mapping, useOriginal: original,
    level: inferredLevel ?? defaults.level,
    schoolPeriod: inferredPeriod ?? defaults.schoolPeriod,
    universityPeriod: universityPeriod(sheet.name, defaults.admissionYear) ?? defaults.universityPeriod,
    admissionYear: defaults.admissionYear,
    included: original || (mapping.subject !== undefined && (mapping.grade !== undefined || kind === 'university' && mapping.evaluation !== undefined)),
  };
}

export function changeHeader(kind: ImportKind, sheet: SheetData, setup: SheetSetup, header: number): SheetSetup {
  return { ...setup, header, mapping: getMapping(kind, sheet.rows[header] ?? []) };
}

export function parseSheet(kind: ImportKind, sheet: SheetData, setup: SheetSetup): ParsedSheet {
  if (setup.useOriginal) return kind === 'school' ? parseOriginalSchool(sheet) : parseOriginalUniversity(sheet, setup);
  const entries: ImportRow[] = [];
  const errors: ImportIssue[] = [];
  const { mapping, header } = setup;
  if (mapping.subject === undefined || (mapping.grade === undefined && (kind === 'school' || mapping.evaluation === undefined))) {
    return { entries, errors: [{ row: Math.max(1, header + 1), message: 'Asocia la columna de ramo o asignatura y la de nota o evaluación.' }] };
  }
  const creditsByCourse = new Map<string, number>();
  for (let index = header + 1; index < sheet.rows.length; index++) {
    const raw = sheet.rows[index];
    const get = (key: Field) => cellText(raw[mapping[key] ?? -1]);
    if (!Object.keys(mapping).some((key) => get(key as Field))) continue;
    const subject = get('subject');
    const evaluation = get('evaluation');
    const gradeText = get('grade');
    const grade = normalizeUniversityGrade(gradeText);
    const rawPeriod = get('period');
    const source = { sheet: sheet.name, row: index + 1, subject, evaluation, grade };
    const warn = (message: string) => errors.push({ row: index + 1, message });
    if (gradeText && grade === null) {
      warn('La nota debe estar entre 1,00 y 7,00.');
      continue;
    }
    if (kind === 'school') {
      const levelText = get('level');
      const level = levelText ? schoolLevel(levelText) : setup.level;
      const period = rawPeriod ? schoolPeriod(rawPeriod) : setup.schoolPeriod;
      const removed = ['si', 'true', '1', 'x', 'eliminada', 'eliminado', 'borrada', 'descartada'].includes(normalizeLabel(get('removed')));
      if (!level || !period || grade === null || (!subject && period !== 'annual') || (removed && period === 'annual')) {
        warn('Revisa el nivel, el semestre, la asignatura y la nota.');
        continue;
      }
      entries.push({ ...source, kind, level, period, removed });
    } else {
      const period = rawPeriod ? universityPeriod(rawPeriod, setup.admissionYear) : setup.universityPeriod;
      const creditsText = get('credits');
      const credits = decimal(creditsText);
      const weightText = get('weight');
      const weight = decimal(weightText.replace(/%$/, ''));
      if (!subject || !period || (creditsText && (credits === null || !Number.isInteger(credits))) ||
          (weightText && (weight === null || weight > 100)) || (evaluation && weight === null) ||
          (weightText && grade === null && !evaluation)) {
        warn('Revisa el ramo, el semestre, los créditos enteros y la ponderación de la evaluación.');
        continue;
      }
      const code = get('code').toUpperCase();
      const key = JSON.stringify([period, code || normalizeLabel(subject)]);
      const priorCredits = creditsByCourse.get(key);
      if (credits !== null && priorCredits !== undefined && priorCredits !== credits) {
        warn('Este ramo tiene créditos distintos en otra fila.');
        continue;
      }
      if (credits !== null) creditsByCourse.set(key, credits);
      entries.push({ ...source, kind, period, code, credits, weight, recorded: weight === null && grade !== null });
    }
  }
  return { entries, errors };
}

function parseOriginalSchool(sheet: SheetData): ParsedSheet {
  const entries: SchoolImport[] = [];
  const configurations = [
    { first: [3, 13, 1, 14], second: [3, 13, 18, 30], annual: [3, 13, 32, 35], deleted: [[16,17,14,14,0]] },
    { first: [21, 32, 1, 15], second: [21, 32, 19, 35], annual: [21, 32, 37, 40], deleted: [[35,36,15,15,0],[35,36,34,35,1]] },
    { first: [40, 52, 1, 16], second: [40, 52, 19, 33], annual: [40, 52, 35, 38], deleted: [[55,56,15,16,0],[55,56,32,33,1]] },
    { first: [59, 72, 2, 12], second: [60, 73, 15, 25], annual: [60, 73, 26, 30], deleted: [[75,76,10,10,0],[76,77,23,23,1]] },
  ];
  const get = (row: number, col: number) => cellText(sheet.rows[row - 1]?.[col]);
  const subjectName = (name: string) => ['h del arte', 'h del a'].includes(normalizeLabel(name)) ? 'Historia del Arte' : name;
  configurations.forEach(({ first, second, annual, deleted }, index) => {
    const level = nemLevels[index];
    const add = (row: number, period: Period, subject: string, value: string, removed = false, evaluation = '') => {
      const grade = normalizeUniversityGrade(value);
      if (grade !== null) entries.push({ kind: 'school', sheet: sheet.name, row, level, period, subject: subjectName(subject), evaluation, grade, removed });
    };
    [first, second].forEach(([start, end, from, to], term) => {
      const period = term === 0 ? 'firstSemester' : 'secondSemester';
      for (let row = start; row <= end; row++) {
        const subject = get(row, from - 1) || (index === 3 ? get(row, from - 2) : '');
        if (!subject) continue;
        for (let col = from; col < to; col++) add(row, period, subject, get(row, col));
      }
    });
    for (let row = annual[0]; row <= annual[1]; row++) {
      const subject = get(row, annual[2]) || (index === 3 ? get(row, annual[2] + 1) : '');
      if (subject) add(row, 'annual', subject, get(row, annual[3]));
    }
    add(84 + index, 'annual', '', get(84 + index, 1));
    for (const [start, end, from, to, term] of deleted) {
      for (let row = start; row <= end; row++) {
        for (let col = from; col <= to; col++) {
          const value = get(row, col);
          const match = value.match(/^(.+):\s*(\d[.,]?\d?)$/);
          const reversed = value.match(/^(\d[.,]\d+)\s+(.+)$/);
          if (match || reversed) {
            add(row, term === 0 ? 'firstSemester' : 'secondSemester', match?.[1] ?? reversed![2], match?.[2] ?? reversed![1], true);
          }
        }
      }
    }
  });
  return { entries, errors: [] };
}

function parseOriginalUniversity(sheet: SheetData, setup: SheetSetup): ParsedSheet {
  const entries: UniversityImport[] = [];
  const errors: ImportIssue[] = [];
  const get = (row: number, col: number) => cellText(sheet.rows[row - 1]?.[col]);
  const period = setup.universityPeriod;
  if (!period) return { entries, errors: [{ row: 1, message: 'Indica el semestre de esta hoja.' }] };
  const aliases: Record<string, string> = {
    calculo: 'Cálculo I', algebra: 'Álgebra Lineal', desafios: 'Desafíos de la Ingeniería',
    quimica: 'Química para Ingeniería', filosofia: 'Filosofía: ¿Para Qué?', teologico: 'Esperanza Cristiana',
    exploratorio: 'Computación: Ciencia y Tecnología', 'ecuaciones diferenciales ordinarias': 'Ecuaciones Diferenciales',
    etica: 'Ética para Ingeniería', 'principios ecologicos y medioambiente': 'Principios Ecológicos y Medio Ambiente',
    innova: 'Investigación, Innovación y Emprendimiento', atletismo: 'Selección de Atletismo Hombres',
    'seleccion atletismo': 'Selección de Atletismo Hombres',
  };
  const addCourse = (name: string, header: number, col: number, summaryRow?: number) => {
    const subject = aliases[normalizeLabel(name)] ?? name;
    if (!subject) return;
    const credits = decimal(get(header + 1, col + 3));
    const common = { kind: 'university' as const, subject, sheet: sheet.name, code: '', credits, period, original: true };
    let bonus: number | undefined;
    for (let row = header + 4; row <= header + 21; row++) {
      const evaluation = get(row, col);
      const rawWeight = get(row, col + 1);
      const share = decimal(rawWeight.replace(/%$/, ''));
      if (!evaluation || share === null) continue;
      const weight = rawWeight.endsWith('%') ? share : share * 100;
      const gradeValue = get(row, col + 2);
      if (normalizeLabel(evaluation) === 'bonificacion' && weight === 0) {
        const value = decimal(gradeValue);
        if (value !== null) bonus = value / 10;
        continue;
      }
      if (normalizeLabel(evaluation) === 'coins' && weight === 0) continue;
      const number = decimal(gradeValue);
      const grade = number !== null && number >= 10 && number <= 70 ? number / 10 : normalizeUniversityGrade(gradeValue);
      if (weight > 100 || (gradeValue && grade === null)) {
        errors.push({ row, message: 'La evaluación «' + evaluation + '» tiene una nota o ponderación inválida.' });
        continue;
      }
      entries.push({ ...common, row, evaluation, grade, weight });
    }
    const recorded = summaryRow ? normalizeUniversityGrade(get(summaryRow, header === 8 ? 12 : 17)) : null;
    if (recorded !== null || bonus !== undefined || !entries.some((entry) => entry.subject === subject && entry.period === period)) {
      entries.push({ ...common, row: summaryRow ?? header, evaluation: '', grade: recorded, weight: null, recorded: recorded !== null, bonus });
    }
  };
  for (const offset of [0, 5, 10, 15, 20]) {
    addCourse(get(8, offset), 8, offset, 2 + offset / 5);
    addCourse(get(37, offset), 37, offset, 2 + offset / 5);
  }
  const secondary = get(2, 15);
  const grade = normalizeUniversityGrade(get(2, 17));
  if (secondary && grade !== null && !get(37, 0)) {
    entries.push({
      kind: 'university', sheet: sheet.name, row: 2, subject: aliases[normalizeLabel(secondary)] ?? secondary,
      evaluation: '', grade, period, code: '', credits: decimal(get(2, 18)), weight: null, recorded: true, original: true,
    });
  }
  return { entries, errors };
}
