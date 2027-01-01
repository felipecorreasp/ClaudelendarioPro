import { backupValueRule, isRecord } from './backupSchema';
import { getLocalSnapshot, isAppStorageKey } from './storage';
import type { AppSnapshot } from './storage';
import type { CalendarEvent, UserPreferences } from '@/types';

interface BackupProfile {
  name: string;
  email: string | null;
  avatarUrl: string | null;
}

const prefix = 'claudelendario-';
const preferencesKey = prefix + 'preferences';
const eventsKey = prefix + 'events';
const maxBytes = 24 * 1024 * 1024;
const dateStamp = (value: unknown): value is string => typeof value === 'string'
  && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value)
  && Number.isFinite(Date.parse(value));

export function createAppBackup(profile: BackupProfile, preferences: UserPreferences, events: CalendarEvent[], now = new Date()) {
  const snapshot = getLocalSnapshot();
  return {
    ...snapshot,
    version: 1,
    exportedAt: now.toISOString(),
    profile,
    state: { ...snapshot.state, [preferencesKey]: JSON.stringify(preferences), [eventsKey]: JSON.stringify(events) },
  };
}

function profileIsValid(value: unknown) {
  return isRecord(value) && typeof value.name === 'string'
    && (value.email === null || typeof value.email === 'string')
    && (value.avatarUrl === null || typeof value.avatarUrl === 'string');
}

const metadataKeys = new Set(['state', 'updated_at', 'version', 'exportedAt', 'profile']);

export function parseAppBackup(source: string) {
  let file: unknown;
  try {
    file = JSON.parse(source.replace(/^\uFEFF/, ''));
  } catch {
    throw new Error('El archivo está dañado o no contiene JSON válido.');
  }
  if (!isRecord(file) || !isRecord(file.state) || Object.keys(file).some((key) => !metadataKeys.has(key))
    || (file.updated_at !== null && !dateStamp(file.updated_at))) {
    throw new Error('El archivo no tiene la estructura de un respaldo de Claudelendario.');
  }
  if (file.version !== undefined && file.version !== 1) {
    throw new Error('Esta versión del respaldo es incompatible con la app.');
  }
  if (file.version === 1 && (!dateStamp(file.exportedAt) || !profileIsValid(file.profile))) {
    throw new Error('Faltan la fecha o los datos de perfil del respaldo.');
  }
  if (file.version === undefined && (file.exportedAt !== undefined || file.profile !== undefined)) {
    throw new Error('El archivo no indica una versión de respaldo válida.');
  }

  const state: AppSnapshot['state'] = {};
  const values = new Map<string, unknown>();
  for (const [key, serialized] of Object.entries(file.state)) {
    const field = key.slice(prefix.length);
    const validate = isAppStorageKey(key) ? backupValueRule(field) : undefined;
    if (!validate) throw new Error(`El archivo incluye una sección incompatible (${key}).`);
    if (typeof serialized !== 'string') throw new Error(`El formato de la sección «${field}» no es válido.`);
    let value: unknown;
    try {
      value = JSON.parse(serialized, (name, item: unknown) => {
        if (name === '__proto__' || name === 'prototype' || name === 'constructor') throw new Error();
        return item;
      });
    } catch {
      throw new Error(`La sección «${field}» contiene datos dañados.`);
    }
    if (!validate(value)) throw new Error(`La estructura de la sección «${field}» es incompatible.`);
    state[key] = serialized;
    values.set(field, value);
  }
  return {
    state,
    date: typeof file.exportedAt === 'string' ? file.exportedAt : file.updated_at,
    summary: summarizeBackup(values),
  };
}

export async function readAppBackup(file: File) {
  if (!/\.json$/i.test(file.name)) throw new Error('Selecciona un archivo de respaldo .json.');
  if (!file.size || file.size > maxBytes) throw new Error('El respaldo debe tener contenido y pesar hasta 24 MB.');
  return parseAppBackup(await file.text());
}

const records = (value: unknown) => Array.isArray(value) ? value.filter(isRecord) : [];
const fields = (value: unknown) => isRecord(value) ? Object.keys(value).length : 0;

function summarizeBackup(values: Map<string, unknown>) {
  const university = values.get('university-state-v2');
  const curriculum = records(isRecord(university) ? university.curriculum : values.get('curriculum-excel-v1') ?? values.get('curriculum'));
  const tracked = records(isRecord(university) ? university.tracked : values.get('university-grades-excel-v1') ?? values.get('university-grades'));
  const school = values.get('school-courses-v1');
  const legacySchool = values.get('school-grades-excel-v1');
  const grades = Array.isArray(school)
    ? records(school).map(({ grades }) => grades).filter(isRecord)
    : isRecord(legacySchool) ? Object.values(legacySchool).filter(isRecord) : [];
  const schoolNotes = grades.reduce((count, { subjects }) => count + records(subjects).reduce((total, subject) => total
    + (Array.isArray(subject.firstSemester) ? subject.firstSemester.length : 0)
    + (Array.isArray(subject.secondSemester) ? subject.secondSemester.length : 0), 0), 0);
  const universityNotes = tracked.reduce((total, row) => total + Number(typeof row.importedNote === 'number')
    + records(row.assessments).reduce((count, assessment) => count + Number(typeof assessment.grade === 'number')
      + (isRecord(assessment.detail) ? records(assessment.detail.groups).reduce((partials, group) => partials
        + records(group.entries).filter(({ value }) => typeof value === 'number').length, 0) : 0), 0), 0);
  const events = records(values.get('events'));
  const tasks = events.filter(({ task }) => isRecord(task)).length;
  const study = values.get('study-v1');
  return {
    courses: curriculum.length,
    events: events.length - tasks,
    tasks: tasks + (isRecord(study) ? records(study.tasks).length : 0),
    notes: schoolNotes + universityNotes + curriculum.filter(({ note }) => typeof note === 'string' && note.trim()).length,
    settings: fields(values.get('preferences')) + Number(values.has('academic-mode')) + Number(values.has('hidden-calendar-categories'))
      + (isRecord(study) ? fields(study.settings) : 0),
    sections: values.size,
  };
}
