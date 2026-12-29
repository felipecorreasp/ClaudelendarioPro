import { cellText, normalizeLabel } from '@/lib/gradeImport';
import { readGradeWorkbook } from '@/lib/gradeWorkbook';
import { activityTypes, normalizeCourseCode, parseUcModules } from '@/lib/schedule';
import type { ScheduleCourse, ScheduleMeeting, ScheduleSection } from '@/lib/schedule';

type RecordData = Record<string, unknown>;

function object(value: unknown): RecordData {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Cada ramo, sección o actividad debe ser un objeto.');
  return Object.fromEntries(Object.entries(value).map(([key, cell]) => [normalizeLabel(key), cell]));
}

const field = (entry: RecordData, ...names: string[]) => names.map((name) => entry[name]).find((value) => value != null && value !== '');
const string = (value: unknown) => typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '';

function requireSemester(entry: RecordData, expected: string) {
  const declared = text(entry, 'semestre', 'semester', 'periodo', 'period');
  if (declared && declared !== expected) throw new Error(`El archivo indica ${declared}. El horario abierto es de ${expected}.`);
}

function flattenJson(value: unknown, semester: string) {
  const root = Array.isArray(value) ? null : object(value);
  if (root) requireSemester(root, semester);
  const source = root ? field(root, 'ramos', 'courses') : value;
  if (!Array.isArray(source)) throw new Error('El JSON debe contener una lista de ramos o filas en «ramos».');
  return source.flatMap((item) => {
    const course = object(item);
    requireSemester(course, semester);
    const sections = field(course, 'secciones', 'sections');
    if (sections === undefined) return [course];
    if (!Array.isArray(sections) || !sections.length) throw new Error('Cada ramo importado debe tener al menos una sección.');
    return sections.map((entry) => ({ ...course, ...object(entry) }));
  });
}

function text(entry: RecordData, ...names: string[]) {
  return string(field(entry, ...names));
}

function readMeeting(entry: RecordData, defaultRoom: string): ScheduleMeeting {
  const rawType = text(entry, 'tipo', 'actividad', 'tipo de actividad', 'type');
  const type = activityTypes.find((item) => normalizeLabel(item) === normalizeLabel(rawType))
    ?? (normalizeLabel(rawType) === 'lab' ? 'Laboratorio' : undefined);
  const modules = text(entry, 'modulos', 'modulo', 'modulos uc', 'modules');
  if (rawType && !type) throw new Error('Tipo de actividad inválido: ' + rawType + '.');
  if (!parseUcModules(modules)) throw new Error('Módulos inválidos: ' + (modules || 'vacío') + '. Usa L-W-V:1 o M-J:3.');
  return { type: type ?? 'Cátedra', modules, room: text(entry, 'sala', 'room') || defaultRoom };
}

function optionalMetadata(existing: string, next: string, label: string, code: string, nrc: string) {
  if (existing && next && existing !== next) throw new Error(code + ' · NRC ' + nrc + ' tiene datos distintos para ' + label + '.');
  return existing || next;
}

export async function readScheduleFile(file: File, semester: string): Promise<ScheduleCourse[]> {
  if (!/\.(json|csv)$/i.test(file.name)) throw new Error('Elige un archivo JSON o CSV.');
  if (!file.size || file.size > 12 * 1024 * 1024) throw new Error('El archivo debe tener contenido y pesar hasta 12 MB.');
  let records: RecordData[];
  if (/\.json$/i.test(file.name)) {
    let parsed: unknown;
    try { parsed = JSON.parse(await file.text()); }
    catch { throw new Error('El archivo no contiene un JSON válido.'); }
    records = flattenJson(parsed, semester);
  } else {
    const [sheet] = await readGradeWorkbook(file);
    const rows = sheet?.rows.filter((row) => row.some((cell) => cellText(cell))) ?? [];
    const [headers, ...values] = rows;
    records = headers ? values.map((row) => object(Object.fromEntries(headers.map((cell, index) => [
      cellText(cell), cellText(row[index]),
    ])))) : [];
  }

  const courses = new Map<string, ScheduleCourse>();
  const creditsBySection = new Map<ScheduleSection, string>();
  for (const [index, entry] of records.entries()) {
    try {
      requireSemester(entry, semester);
      const code = normalizeCourseCode(text(entry, 'sigla', 'codigo', 'code'));
      const nrc = text(entry, 'nrc');
      if (!/^[A-Z][A-Z0-9-]*$/.test(code) || !/^\d+$/.test(nrc)) throw new Error('Completa una sigla y un NRC numérico.');
      const course = courses.get(code) ?? { code, name: '', sections: [] };
      course.name ||= text(entry, 'nombre', 'ramo', 'name');
      let section = course.sections.find((item) => item.nrc === nrc);
      if (!section) {
        section = { nrc, number: '', professor: '', campus: '', credits: 0, meetings: [] };
        course.sections.push(section);
      }
      section.number = optionalMetadata(section.number, text(entry, 'seccion', 'numero', 'section', 'number'), 'sección', code, nrc);
      section.professor = optionalMetadata(section.professor, text(entry, 'profesor', 'docente', 'professor'), 'profesor', code, nrc);
      section.campus = optionalMetadata(section.campus, text(entry, 'campus'), 'campus', code, nrc);
      const credits = text(entry, 'creditos', 'credits');
      if (credits && !/^\d+$/.test(credits)) throw new Error('Los créditos deben ser un entero mayor o igual a cero.');
      const stored = optionalMetadata(creditsBySection.get(section) ?? '', credits, 'créditos', code, nrc);
      creditsBySection.set(section, stored);
      section.credits = stored ? Number(stored) : 0;
      const meetings = field(entry, 'horarios', 'actividades', 'bloques', 'meetings');
      if (meetings !== undefined && (!Array.isArray(meetings) || !meetings.length)) throw new Error('«Horarios» debe ser una lista de actividades.');
      const room = text(entry, 'sala', 'room');
      const incoming = Array.isArray(meetings) ? meetings.map((item) => readMeeting(object(item), room)) : [readMeeting(entry, room)];
      for (const meeting of incoming) {
        if (!section.meetings.some((item) => item.type === meeting.type && item.modules === meeting.modules && item.room === meeting.room)) {
          section.meetings.push(meeting);
        }
      }
      courses.set(code, course);
    } catch (error) {
      throw new Error('Registro ' + (index + 1) + ' · ' + (error instanceof Error ? error.message : 'Datos inválidos.'));
    }
  }

  if (!courses.size) throw new Error('El archivo no contiene secciones.');
  for (const course of courses.values()) {
    for (const section of course.sections) {
      if (!creditsBySection.get(section)) throw new Error(course.code + ' · NRC ' + section.nrc + ' requiere créditos.');
    }
  }
  return [...courses.values()];
}

export function mergeScheduleCourses(current: ScheduleCourse[], incoming: ScheduleCourse[]) {
  const byCode = new Map(current.map((course) => [course.code, course]));
  for (const course of incoming) {
    const existing = byCode.get(course.code);
    const sections = new Map(existing?.sections.map((section) => [section.nrc, section]));
    for (const section of course.sections) {
      sections.set(section.nrc, { ...section, excluded: sections.get(section.nrc)?.excluded ?? section.excluded });
    }
    byCode.set(course.code, { ...existing, ...course, name: course.name || existing?.name || '', sections: [...sections.values()] });
  }
  return [...byCode.values()];
}
