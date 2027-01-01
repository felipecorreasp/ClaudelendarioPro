import { levels } from '@/lib/schoolGrades';
import type { Level, SchoolYear } from '@/lib/schoolGrades';
import { finalCourseGrade } from '@/lib/universityGrades';
import type { TrackedCourse } from '@/lib/universityGrades';
import type { CurriculumCategory, CurriculumCourse, UniversityAssessment } from '@/types';
import { normalizeLabel, universityImportKey } from '@/lib/gradeImport';
import type { ImportMode, SchoolImport, UniversityImport } from '@/lib/gradeImport';

export type SchoolYears = Record<Level, SchoolYear>;

export interface UniversityGradeState {
  curriculum: CurriculumCourse[];
  curriculumCategories?: CurriculumCategory[];
  tracked: TrackedCourse[];
  showWorkbook: boolean;
  detailsReady?: boolean;
  admissionYear?: number;
  projectionYear?: number;
  excludedCurriculumIds?: string[];
}

export function mergeSchoolImport(current: SchoolYears, rows: SchoolImport[], mode: ImportMode): SchoolYears {
  const years = Object.fromEntries(levels.map((level) => [
    level, mode === 'replace' ? { subjects: [] } : structuredClone(current[level]),
  ])) as SchoolYears;

  for (const row of rows) {
    if (row.grade === null) continue;
    const year = years[row.level];
    if (row.period === 'annual' && !row.subject) {
      year.recordedAverage = row.grade;
      continue;
    }
    if (row.removed && row.period !== 'annual') {
      year.removedGrades ??= [];
      year.removedGrades.push({ subject: row.subject, semester: row.period, grade: row.grade, evaluation: row.evaluation || undefined });
      continue;
    }
    let subject = year.subjects.find((item) => normalizeLabel(item.name) === normalizeLabel(row.subject));
    if (!subject) {
      subject = { name: row.subject, teacher: '', color: '#b7d7f5', weight: 1, firstSemester: [], secondSemester: [] };
      year.subjects.push(subject);
    }
    if (row.period === 'annual') {
      subject.reportCard = { ...subject.reportCard, annual: row.grade };
    } else {
      subject.evaluationNames ??= {};
      const names = subject.evaluationNames[row.period] ?? Array<string>(subject[row.period].length).fill('');
      subject.evaluationNames[row.period] = [...names, row.evaluation];
      subject[row.period].push(row.grade);
    }
  }
  return years;
}

function addNewAssessments(old: UniversityAssessment[], incoming: UniversityAssessment[]) {
  const signature = ({ name, weight, grade }: UniversityAssessment) => JSON.stringify([normalizeLabel(name), weight, grade]);
  const remaining = new Map<string, number>();
  for (const item of old) {
    const key = signature(item);
    remaining.set(key, (remaining.get(key) ?? 0) + 1);
  }
  const added = incoming.filter((item) => {
    const key = signature(item);
    const count = remaining.get(key) ?? 0;
    if (count === 0) return true;
    remaining.set(key, count - 1);
    return false;
  });
  return [...old, ...added];
}

export function mergeUniversityImport(current: UniversityGradeState, rows: UniversityImport[], mode: ImportMode): UniversityGradeState {
  const curriculum: CurriculumCourse[] = current.curriculum.map((row) => mode === 'replace'
    ? { ...row, note: '', status: 'Pendiente' }
    : { ...row });
  const tracked = mode === 'replace' ? [] : [...current.tracked];
  const excluded = new Set(current.excludedCurriculumIds);
  const groups = new Map<string, UniversityImport[]>();

  for (const row of rows) {
    const key = universityImportKey(row);
    const group = groups.get(key) ?? [];
    group.push(row);
    groups.set(key, group);
  }

  for (const group of groups.values()) {
    const first = group[0];
    const byName = (name: string) => normalizeLabel(name) === normalizeLabel(first.subject);
    const sameSemester = curriculum.filter((row) => row.semester === first.period);
    const candidates = first.code ? sameSemester.filter((row) => row.sigla.toUpperCase() === first.code) : sameSemester.filter((row) => byName(row.name));
    const namedMatches = candidates.filter((item) => byName(item.name));
    const row = candidates.length === 1 ? candidates[0] : namedMatches.length === 1 ? namedMatches[0] : undefined;
    const currentIndex = tracked.findIndex((item) => row && item.curriculumId === row.id ||
      !item.curriculumId && item.semester === first.period && (first.code ? item.code === first.code : byName(item.name)));
    const existing = tracked[currentIndex];
    const credits = group.find((item) => item.credits !== null)?.credits ?? row?.credits ?? existing?.credits ?? 0;
    const incoming = group.filter((item) => item.weight !== null).map((item, index) => ({
      name: item.evaluation || 'Evaluación ' + (index + 1),
      weight: item.weight ?? 0,
      grade: item.grade,
    }));
    const recorded = [...group].reverse().find((item) => item.recorded)?.grade ?? undefined;
    const course: TrackedCourse = {
      ...existing,
      id: existing?.id ?? crypto.randomUUID(),
      curriculumId: row?.id,
      code: row?.sigla ?? first.code,
      name: row?.name ?? first.subject,
      credits,
      room: existing?.room ?? '',
      color: existing?.color ?? '#b7d7f5',
      semester: first.period,
      assessments: incoming.length ? addNewAssessments(existing?.assessments ?? [], incoming) : existing?.assessments ?? [],
      importedNote: recorded ?? existing?.importedNote,
      roundToTenth: first.original || existing?.roundToTenth,
      bonus: group.find((item) => item.bonus !== undefined)?.bonus ?? existing?.bonus,
      planned: !incoming.length && recorded === undefined && (existing?.planned ?? !existing),
    };
    if (currentIndex < 0) tracked.push(course);
    else tracked[currentIndex] = course;

    if (row) {
      excluded.delete(row.id);
      row.credits = credits;
      const final = recorded ?? finalCourseGrade(course.assessments, course);
      if (final !== null && !row.note.trim()) {
        row.note = final.toFixed(2);
        row.status = 'Cursado';
      } else if (!row.note.trim() && course.assessments.length && row.status === 'Pendiente') {
        row.status = 'En curso';
      }
    }
  }
  return { ...current, curriculum, tracked, excludedCurriculumIds: [...excluded], showWorkbook: mode === 'append' && current.showWorkbook };
}
