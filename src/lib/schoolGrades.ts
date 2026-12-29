import type { SchoolSubject } from '@/types';

export const levels = ['5° Básico', '6° Básico', '7° Básico', 'I° Medio', 'II° Medio', 'III° Medio', 'IV° Medio'] as const;
export type Level = (typeof levels)[number];
export const nemLevels = ['I° Medio', 'II° Medio', 'III° Medio', 'IV° Medio'] as const;
export const semesters = ['firstSemester', 'secondSemester'] as const;
export type Semester = (typeof semesters)[number];
export type Period = Semester | 'annual';
export const periodLabels: Record<Period, string> = {
  firstSemester: 'Primer Semestre',
  secondSemester: 'Segundo Semestre',
  annual: 'Resumen Anual',
};

export interface Subject extends SchoolSubject {
  area?: string;
  reportCard?: Partial<Record<Period, number>>;
  evaluationNames?: Partial<Record<Semester, string[]>>;
  informativeGroups?: Partial<Record<Semester, number[]>>;
}

export interface SchoolYear {
  subjects: Subject[];
  recordedAverage?: number;
  removedGrades?: { subject: string; semester: Semester; grade: number; evaluation?: string }[];
  informativeCounts?: Partial<Record<Semester, number>>;
  informativeWidths?: Partial<Record<Semester, number[]>>;
  workbookLayoutApplied?: boolean;
}

export const informativeLabel = (group: number) => group === 0 ? 'Sin informativa' : group + 'ª informativa';

export function informativeNotes(subject: Subject, semester: Semester, group: number) {
  return subject[semester].flatMap((grade, index) => (subject.informativeGroups?.[semester]?.[index] ?? 0) === group
    ? [{ grade, index, name: subject.evaluationNames?.[semester]?.[index] }]
    : []);
}

export function editInformativeNotes(subject: Subject, semester: Semester, group: number, offset: number, values: (number | null)[]): Subject {
  const notes = subject[semester].map((grade, index) => ({
    grade: grade as number | null,
    group: subject.informativeGroups?.[semester]?.[index] ?? 0,
    name: subject.evaluationNames?.[semester]?.[index] ?? '',
  }));
  const positions = informativeNotes(subject, semester, group);
  values.forEach((grade, index) => {
    const target = positions[offset + index];
    if (target) notes[target.index].grade = grade;
    else if (grade !== null) notes.push({ grade, group, name: '' });
  });
  const remaining = notes.filter((note): note is typeof note & { grade: number } => note.grade !== null);
  return {
    ...subject,
    [semester]: remaining.map(({ grade }) => grade),
    informativeGroups: { ...subject.informativeGroups, [semester]: remaining.map(({ group }) => group) },
    evaluationNames: subject.evaluationNames
      ? { ...subject.evaluationNames, [semester]: remaining.map(({ name }) => name) }
      : undefined,
  };
}

interface GradeReference {
  subject: string;
  semester: Semester;
  index: number;
  grade: number;
}

interface AverageUnit {
  name: string;
  weight: number;
  subjectGrades: GradeReference[][];
}

export const formatGrade = (grade: number | null | undefined) => grade == null
  ? '—'
  : grade.toLocaleString('es-CL', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function parseGrade(input: string): number | null {
  const text = input.trim();
  if (!/^\d([.,]\d{1,2})?$/.test(text)) return null;
  const grade = Number(text.replace(',', '.'));
  return grade >= 1 && grade <= 7 ? grade : null;
}

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

export function mean(values: number[]): number | null {
  return values.length ? sum(values) / values.length : null;
}

export function roundSemesterGrade(grade: number): number;
export function roundSemesterGrade(grade: number | null): number | null;
export function roundSemesterGrade(grade: number | null) {
  return grade === null ? null : Math.round(grade * 10 + 1e-10) / 10;
}

export const semesterGrade = (grades: number[]) => roundSemesterGrade(mean(grades));
export const formatSemesterGrade = (grade: number | null) => grade === null ? '—'
  : grade.toLocaleString('es-CL', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

function unitsFor(subjects: Subject[], semester: Semester): AverageUnit[] {
  const units: AverageUnit[] = [];
  const areas = new Map<string, AverageUnit>();

  for (const subject of subjects) {
    if (!subject[semester].length) continue;
    const grades = subject[semester].map((grade, index) => ({ subject: subject.name, semester, grade, index }));
    if (subject.area) {
      const key = schoolAreaKey(subject.area);
      const area = areas.get(key);
      if (area) {
        area.subjectGrades.push(grades);
      } else {
        const newArea = { name: subject.area, weight: 1, subjectGrades: [grades] };
        areas.set(key, newArea);
        units.push(newArea);
      }
    } else {
      units.push({ name: subject.name, weight: subject.weight, subjectGrades: [grades] });
    }
  }
  return units;
}

export const schoolAreaKey = (area: string) => area.trim().toLocaleLowerCase('es-CL');

export function semesterBreakdown(subjects: Subject[], semester: Semester) {
  return unitsFor(subjects, semester).map(({ name, weight, subjectGrades }) => {
    const grades = subjectGrades.flat();
    return { name, weight, average: roundSemesterGrade(sum(grades.map(({ grade }) => grade)) / grades.length) };
  });
}

export function periodAverage(subjects: Subject[], period: Period): number | null {
  if (period === 'annual') {
    const first = periodAverage(subjects, 'firstSemester');
    const second = periodAverage(subjects, 'secondSemester');
    return first === null || second === null ? null : (first + second) / 2;
  }
  const units = semesterBreakdown(subjects, period);
  return units.length ? sum(units.map(({ average, weight }) => average * weight)) / sum(units.map(({ weight }) => weight)) : null;
}

export function recordedOrCalculatedAverage(year: SchoolYear): number | null {
  const value = year.recordedAverage ?? periodAverage(year.subjects, 'annual');
  return value === null ? null : Math.round((value + Number.EPSILON) * 100) / 100;
}

export function getNem(annualAverages: (number | null)[]): number | null {
  const average = mean(annualAverages.filter((grade): grade is number => grade !== null));
  return average === null ? null : Math.round((average + Number.EPSILON) * 100) / 100;
}

export function removableCount(subjects: Subject[], period: Period) {
  const activeSemesters = period === 'annual' ? semesters : [period];
  return sum(activeSemesters.flatMap((semester) => unitsFor(subjects, semester)
    .map(({ subjectGrades }) => Math.max(0, subjectGrades.flat().length - 1))));
}

export function recommendGradeRemovals(subjects: Subject[], period: Period, limit: number) {
  const current = periodAverage(subjects, period);
  if (current === null) return null;

  const budget = Math.min(Math.max(0, Math.floor(limit)), removableCount(subjects, period));
  const activeSemesters = period === 'annual' ? semesters : [period];
  let bestByCount: ({ average: number; removals: GradeReference[] } | undefined)[] = [{ average: 0, removals: [] }];

  for (const semester of activeSemesters) {
    const units = unitsFor(subjects, semester);
    const semesterWeight = sum(units.map(({ weight }) => weight));
    for (const { weight, subjectGrades } of units) {
      const allGrades = subjectGrades.flat();
      // Keep one highest grade per unit. Any fixed number of removals from this unit
      // yields the greatest remaining mean by removing the lowest eligible grades.
      const eligible = [...allGrades].sort((left, right) => left.grade - right.grade).slice(0, -1);
      const contribution = weight / semesterWeight / activeSemesters.length;
      const options = [sum(allGrades.map(({ grade }) => grade))];
      for (const grade of eligible.slice(0, budget)) options.push(options[options.length - 1] - grade.grade);

      // Combine each unit's best option with every feasible use of the shared budget.
      const next: typeof bestByCount = [];
      for (const [alreadyUsed, previous] of bestByCount.entries()) {
        if (!previous) continue;
        for (let count = 0; count < options.length && alreadyUsed + count <= budget; count++) {
          const total = alreadyUsed + count;
          const average = previous.average + roundSemesterGrade(options[count] / (allGrades.length - count)) * contribution;
          if (!next[total] || average > next[total]!.average + 1e-10) {
            next[total] = { average, removals: [...previous.removals, ...eligible.slice(0, count)] };
          }
        }
      }
      bestByCount = next;
    }
  }

  let best = { average: current, removals: [] as GradeReference[] };
  for (const result of bestByCount) {
    if (result && result.average > best.average + 1e-10) best = result;
  }
  return best;
}
