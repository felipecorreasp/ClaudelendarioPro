import { legacyPresetFingerprints } from '@/data/legacyPresetFingerprints';

const keys = {
  school: 'claudelendario-school-courses-v1',
  schoolOld: 'claudelendario-school-grades-excel-v1',
  schedules: 'claudelendario-school-timetables-v1',
  scheduleOld: 'claudelendario-school-schedule-v1',
  university: 'claudelendario-university-state-v2',
  tracked: ['claudelendario-university-grades-excel-v1', 'claudelendario-university-grades'],
  curriculum: ['claudelendario-curriculum-excel-v1', 'claudelendario-curriculum'],
  paes: 'claudelendario-paes-simulation',
};

type Data = Record<string, unknown>;
function asRecord(value: unknown): Data | undefined {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Data : undefined;
}

async function matches(record: unknown, type: keyof typeof legacyPresetFingerprints) {
  if (!asRecord(record)) return false;
  const canonical = JSON.stringify(record, (_, item: unknown) => {
    const object = asRecord(item);
    return object ? Object.fromEntries(Object.keys(object).sort().map((key) => [key, object[key]])) : item;
  });
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(canonical));
  const hex = Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('');
  const fingerprints: readonly string[] = legacyPresetFingerprints[type];
  return fingerprints.includes(hex);
}

export async function planLegacyPresetCleanup(original: Record<string, string>) {
  const state = { ...original };
  let count = 0;
  const get = (key: string): unknown => key in original ? JSON.parse(original[key]) : undefined;
  const set = (key: string, value: unknown) => { state[key] = JSON.stringify(value); };
  async function strip(list: unknown[], type: 'tracked' | 'curriculum', keepIds = new Set<unknown>()) {
    const remove = await Promise.all(list.map((row) => !keepIds.has(asRecord(row)?.id) && matches(row, type)));
    count += remove.filter(Boolean).length;
    return list.filter((_, index) => !remove[index]);
  }

  const timetable = asRecord(get(keys.schedules));
  const byCourse = { ...asRecord(timetable?.byCourse) };
  for (const [id, item] of Object.entries(byCourse)) {
    if (await matches(item, 'schoolTimetable')) {
      delete byCourse[id];
      count++;
    }
  }
  if (timetable && Object.keys(byCourse).length !== Object.keys(asRecord(timetable.byCourse) ?? {}).length) {
    set(keys.schedules, { ...timetable, byCourse });
  }
  if (await matches(get(keys.scheduleOld), 'schoolTimetable')) {
    delete state[keys.scheduleOld];
    count++;
  }

  const school = get(keys.school);
  if (Array.isArray(school)) {
    const next = [];
    for (const item of school) {
      const course = asRecord(item);
      if (!course || !await matches(course, 'schoolCourses')) next.push(item);
      else {
        count++;
        if (String(course.id) in byCourse) next.push({ ...course, grades: { subjects: [] } });
      }
    }
    set(keys.school, next);
  }
  const schoolOld = asRecord(get(keys.schoolOld));
  if (schoolOld) {
    const next = { ...schoolOld };
    for (const [year, item] of Object.entries(next)) {
      if (await matches(item, 'schoolYears')) {
        delete next[year];
        count++;
      }
    }
    set(keys.schoolOld, next);
  }

  const university = asRecord(get(keys.university));
  const keptTracked = Array.isArray(university?.tracked) ? await strip(university.tracked, 'tracked') : undefined;
  const keptLegacyTracked: unknown[] = [];
  for (const key of keys.tracked) {
    const list = get(key);
    if (!Array.isArray(list)) continue;
    const retained = await strip(list, 'tracked');
    set(key, retained);
    keptLegacyTracked.push(...retained);
  }
  const keepIds = new Set([...(keptTracked ?? []), ...keptLegacyTracked].map((row) => asRecord(row)?.curriculumId));
  if (university) {
    const curriculum = Array.isArray(university.curriculum) ? await strip(university.curriculum, 'curriculum', keepIds) : university.curriculum;
    set(keys.university, { ...university, curriculum, tracked: keptTracked ?? university.tracked });
  }
  for (const key of keys.curriculum) {
    const list = get(key);
    if (Array.isArray(list)) set(key, await strip(list, 'curriculum', keepIds));
  }
  if (await matches(get(keys.paes), 'paes')) {
    delete state[keys.paes];
    count++;
  }

  return { state, count };
}
