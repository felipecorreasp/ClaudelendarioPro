import { normalizeUniversityGrade } from '@/lib/universityGrades';
import type { SheetData } from '@/lib/gradeImport';
import type { CurriculumCategory, CurriculumCourse, CurriculumStatus } from '@/types';
import { createCategory, findCategory, uncategorized } from './curriculumCategories';

export type CurriculumRecord = CurriculumCourse & { prerequisites?: string };
export type ImportCourse = Pick<CurriculumCourse, 'semester' | 'sigla' | 'name' | 'credits'> & {
  status?: CurriculumStatus;
  note?: string;
  prerequisites?: string;
  block?: string;
  categoryName?: string;
  outsidePlan?: boolean;
};

export function parseCurriculumPdfRows(value: unknown): ImportCourse[] {
  if (!Array.isArray(value) || !value.length || value.length > 400) throw new Error('La malla PDF no contiene un plan válido.');
  const rows = parseCurriculumImport(JSON.stringify(value), 'json');
  if (rows.issues.length) throw new Error(rows.issues[0].message);
  return rows.rows.map(({ course }) => course);
}

export const separators = [
  { id: 'tab', value: '\t', label: 'Tabulación (Excel/Sheets)' },
  { id: 'slash', value: '/', label: '/' },
  { id: 'pipe', value: '|', label: '|' },
  { id: 'semicolon', value: ';', label: ';' },
  { id: 'comma', value: ',', label: ',' },
] as const;
type Separator = typeof separators[number];
export type Format = Separator['id'] | 'json';
type RawRow = { position: string; fields: unknown[]; block?: unknown; categoryName?: unknown; outsidePlan?: unknown };
type ImportRow = { position: string; course: ImportCourse };
type ImportIssue = { position: string; message: string };
type ParseResult = { rows: ImportRow[]; issues: ImportIssue[]; formats: Format[] };

const columns = ['semestre', 'sigla', 'nombre', 'creditos', 'estado', 'nota', 'prerrequisitos'];
const semesterPattern = /^\d{4}-[12]$/;
const statusByLabel = new Map<string, CurriculumStatus>([
  ['cursado', 'Cursado'], ['aprobado', 'Cursado'], ['en curso', 'En curso'], ['pendiente', 'Pendiente'],
]);
const designation = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').trim().toLocaleLowerCase('es');
const aliases = new Map([['curso', 'nombre'], ['ramo', 'nombre'], ['periodo', 'semestre'], ['category', 'categoria']]);
const headerKey = (value: unknown) => {
  const key = typeof value === 'string' ? designation(value) : '';
  return aliases.get(key) ?? key;
};
const hasHeaders = (keys: string[]) => columns.slice(0, 4).every((column) => keys.includes(column));

function namedRow(position: string, values: Map<string, unknown>): RawRow {
  return {
    position, fields: columns.map((key) => values.get(key)),
    block: values.get('bloque'), categoryName: values.get('categoria'), outsidePlan: values.get('fueradelplan'),
  };
}

export function curriculumWorkbookText(sheets: SheetData[]) {
  const records = sheets.flatMap(({ rows }) => {
    const index = rows.findIndex((row) => hasHeaders(row.map(headerKey)));
    if (index < 0) return [];
    const headers = rows[index].map(headerKey);
    return rows.slice(index + 1).filter((row) => row.some((cell) => cell !== null && String(cell).trim()))
      .map((row) => Object.fromEntries(headers.flatMap((name, column) => name ? [[name, row[column] ?? '']] : [])));
  });
  if (!records.length) throw new Error('El Excel debe tener encabezados Semestre, Sigla, Nombre y Créditos, y al menos un ramo.');
  return JSON.stringify(records, null, 2);
}
const courseKey = ({ semester, sigla }: Pick<CurriculumCourse, 'semester' | 'sigla'>) => semester.trim() + ':' + sigla.trim().toUpperCase();

function readFields(text: string, separator: Separator) {
  const fields: string[] = [];
  let field = '';
  let quoted = false;
  let closed = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (char === '"') {
        quoted = false;
        closed = true;
      } else {
        field += char;
      }
    } else if (char === separator.value) {
      fields.push(field.trim());
      field = '';
      closed = false;
    } else if (closed && char.trim()) {
      return { fields, quoted, error: 'Después de cerrar las comillas debe venir el separador.' };
    } else if (char === '"' && !field.trim()) {
      quoted = true;
      field = '';
    } else {
      field += char;
    }
  }
  if (!quoted) fields.push(field.trim());
  return { fields, quoted };
}

function findSeparator(line: string) {
  const candidates = separators.map((separator) => ({ separator, ...readFields(line, separator) }));
  const header = candidates.find(({ fields }) => hasHeaders(fields.map(headerKey)));
  if (header) return header.separator;
  const plausible = candidates.find(({ fields, quoted }) =>
    /^(?:\d{4}-[12]|semestre)$/i.test(fields[0] ?? '') && fields.length >= (quoted ? 2 : 5) && fields.length <= columns.length + 1);
  // A decimal comma or an incidental slash should not outrank a separator that yields a full row.
  return plausible?.separator ?? candidates.find(({ fields }) => fields.length > 1)?.separator;
}

function readDelimited(input: string, format: Format | 'auto', result: ParseResult): RawRow[] {
  const lines = input.split(/\r\n|\n|\r/);
  const rows: RawRow[] = [];
  const manual = separators.find(({ id }) => id === format);
  let headers: string[] | undefined;
  let headerSeparator: Separator | undefined;
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];
    if (!line.trim()) continue;
    const position = 'Línea ' + (i + 1);
    const separator = manual ?? headerSeparator ?? findSeparator(line);
    if (!separator) {
      result.issues.push({ position, message: 'No se encontró un separador reconocido.' });
      continue;
    }
    if (!result.formats.includes(separator.id)) result.formats.push(separator.id);
    let parsed = readFields(line, separator);
    while (parsed.quoted && i < lines.length - 1) {
      line += '\n' + lines[++i];
      parsed = readFields(line, separator);
    }
    if (parsed.error || parsed.quoted) {
      result.issues.push({ position, message: parsed.error ?? 'Faltan comillas de cierre.' });
    } else if (hasHeaders(parsed.fields.map(headerKey))) {
      headers = parsed.fields.map(headerKey);
      headerSeparator = separator;
    } else if (headers) {
      rows.push(namedRow(position, new Map(headers.map((key, index) => [key, parsed.fields[index]]))));
    } else {
      rows.push({ position, fields: parsed.fields.slice(0, columns.length), categoryName: parsed.fields[columns.length] });
      if (parsed.fields.length > columns.length + 1) result.issues.push({ position, message: 'Hay más columnas de las esperadas. Incluye encabezados o revisa el separador.' });
    }
  }
  return rows;
}

function readJson(input: string, result: ParseResult): RawRow[] {
  result.formats.push('json');
  try {
    const data: unknown = JSON.parse(input);
    if (!Array.isArray(data)) {
      result.issues.push({ position: 'JSON', message: 'El contenido debe ser un arreglo de objetos.' });
      return [];
    }
    return data.flatMap((item, i) => {
      const position = 'Objeto ' + (i + 1);
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        result.issues.push({ position, message: 'Se esperaba un objeto con los campos de un ramo.' });
        return [];
      }
      return [namedRow(position, new Map(Object.entries(item).map(([key, value]) => [headerKey(key), value])))];
    });
  } catch {
    result.issues.push({ position: 'JSON', message: 'El contenido no es JSON válido.' });
    return [];
  }
}

function validateRow({ fields, position, block, categoryName, outsidePlan }: RawRow, issues: ImportIssue[]): ImportCourse | undefined {
  const [semester, sigla, name, credits, status, note, prerequisites] = fields.map((value) =>
    typeof value === 'string' ? value.trim() : value);
  const issue = (message: string): undefined => {
    issues.push({ position, message });
    return undefined;
  };
  if (fields.length < 5 || fields.length > columns.length) return issue('Se esperaban entre 5 y 7 campos. Encierra entre comillas los campos que contienen el separador.');
  if (typeof semester !== 'string' || !semesterPattern.test(semester)) return issue('Usa un semestre como 2026-1 o 2026-2.');
  if (typeof sigla !== 'string' || !sigla || typeof name !== 'string' || !name) return issue('La sigla y el nombre son obligatorios.');
  const creditCount = typeof credits === 'number' || (typeof credits === 'string' && /^\d+$/.test(credits)) ? Number(credits) : NaN;
  if (!Number.isSafeInteger(creditCount) || creditCount < 0) return issue('Los créditos deben ser un número entero igual o mayor que cero.');
  const courseStatus = typeof status === 'string' ? statusByLabel.get(designation(status)) : undefined;
  if (status != null && status !== '' && !courseStatus) return issue('El estado debe ser Cursado, En curso o Pendiente.');
  const grade = note === undefined ? undefined : note === null ? '' : typeof note === 'number' ? String(note) : note;
  if (grade !== undefined && (typeof grade !== 'string' || (grade && grade.toUpperCase() !== 'A' && normalizeUniversityGrade(grade) === null))) {
    return issue('La nota debe ser un valor de 1 a 7, A, o quedar vacía.');
  }
  let requirements = prerequisites === null ? '' : prerequisites;
  if (Array.isArray(requirements) && requirements.every((item) => typeof item === 'string')) {
    requirements = requirements.map((item) => item.trim()).filter(Boolean).join(', ');
  }
  if (requirements !== undefined && typeof requirements !== 'string') return issue('Los prerrequisitos deben ser texto o una lista de siglas.');
  if ((block != null && typeof block !== 'string') || (categoryName != null && typeof categoryName !== 'string')) {
    return issue('La categoría debe ser texto.');
  }
  if (outsidePlan != null && outsidePlan !== '' && typeof outsidePlan !== 'boolean') return issue('Fuera del plan debe ser verdadero o falso.');
  return {
    semester, sigla: sigla.toUpperCase(), name, credits: creditCount, status: courseStatus, note: grade?.toUpperCase(), prerequisites: requirements,
    ...(block?.trim() ? { block: block.trim() } : {}),
    ...(categoryName?.trim() ? { categoryName: categoryName.trim() } : {}),
    ...(typeof outsidePlan === 'boolean' ? { outsidePlan } : {}),
  };
}

export function resolveImportedCategories(categories: CurriculumCategory[], rows: (ImportCourse & { id: string })[]) {
  const next = [...categories];
  const resolved = rows.map(({ categoryName, ...course }) => {
    const name = categoryName ?? course.block;
    if (!name) return course;
    let category = findCategory(next, name);
    if (!category) {
      category = createCategory(name, 'category-' + course.id);
      next.push(category);
    }
    return { ...course, block: category.id };
  });
  return { categories: next, rows: resolved };
}

export function parseCurriculumImport(text: string, format: Format | 'auto'): ParseResult {
  const input = text.replace(/^\uFEFF/, '');
  const result: ParseResult = { rows: [], issues: [], formats: [] };
  if (!input.trim()) return result;
  const first = input.trimStart()[0];
  const raw = format === 'json' || (format === 'auto' && (first === '[' || first === '{'))
    ? readJson(input, result) : readDelimited(input, format, result);
  const seen = new Map<string, string>();
  for (const row of raw) {
    const course = validateRow(row, result.issues);
    if (!course) continue;
    const key = courseKey(course);
    const previous = seen.get(key);
    if (previous) {
      result.issues.push({ position: row.position, message: `${course.sigla} ya aparece en ${previous.toLowerCase()} para ese semestre.` });
    } else {
      seen.set(key, row.position);
      result.rows.push({ position: row.position, course });
    }
  }
  return result;
}

export function planCurriculumImport<T extends ImportCourse>(courses: CurriculumRecord[], rows: T[]) {
  const existing = new Map<string, CurriculumRecord[]>();
  for (const course of courses) {
    const key = courseKey(course);
    const matches = existing.get(key) ?? [];
    matches.push(course);
    existing.set(key, matches);
  }
  return rows.map((course) => {
    const matches = existing.get(courseKey(course)) ?? [];
    return { course, previous: matches.length === 1 ? matches[0] : undefined, conflict: matches.length > 1 };
  });
}

export function planCurriculumPdf<T extends ImportCourse>(courses: CurriculumRecord[], rows: T[]) {
  const exact = planCurriculumImport(courses, rows);
  const used = new Set(exact.flatMap(({ previous }) => previous ? [previous.id] : []));
  return exact.map((entry) => {
    if (entry.previous || entry.conflict) return entry;
    const matches = courses.filter((item) => item.sigla.trim().toUpperCase() === entry.course.sigla && !used.has(item.id));
    if (matches.length !== 1) return { ...entry, conflict: matches.length > 1 };
    used.add(matches[0].id);
    return { ...entry, previous: matches[0] };
  });
}

export function mergeCurriculumPdf(courses: CurriculumRecord[], rows: (ImportCourse & { id: string })[]): CurriculumRecord[] {
  const plan = planCurriculumPdf(courses, rows);
  if (plan.some(({ conflict }) => conflict)) return courses;
  const matched = new Set(plan.flatMap(({ previous }) => previous ? [previous.id] : []));
  return [
    ...plan.map(({ course, previous }): CurriculumRecord => ({
      ...previous, ...course, id: previous?.id ?? course.id, block: course.block ?? previous?.block ?? uncategorized.id, outsidePlan: false,
      status: course.status === 'Cursado' || previous?.status === 'Cursado' ? 'Cursado' : previous?.status ?? course.status ?? 'Pendiente',
      note: previous?.note ?? '',
      prerequisites: course.prerequisites ?? previous?.prerequisites,
    })),
    ...courses.filter(({ id }) => !matched.has(id)).map((course) => ({ ...course, outsidePlan: true })),
  ];
}

export function mergeCurriculumImport(courses: CurriculumRecord[], rows: (ImportCourse & { id: string })[]): CurriculumRecord[] {
  const updates = new Map<string, CurriculumRecord>();
  const additions: CurriculumRecord[] = [];
  const plan = planCurriculumImport(courses, rows);
  if (plan.some(({ conflict }) => conflict)) return courses;
  for (const { course, previous } of plan) {
    const merged: CurriculumRecord = {
      ...previous, ...course, id: previous?.id ?? course.id, block: course.block ?? previous?.block ?? uncategorized.id,
      status: course.status ?? previous?.status ?? 'Pendiente',
      note: course.note ?? previous?.note ?? '',
      prerequisites: course.prerequisites ?? previous?.prerequisites,
    };
    if (previous) updates.set(previous.id, merged);
    else additions.push(merged);
  }
  return [...courses.map((course) => updates.get(course.id) ?? course), ...additions];
}
