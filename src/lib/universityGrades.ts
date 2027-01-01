import { parseGrade } from '@/lib/schoolGrades';
import type { CurriculumCourse, UniversityAssessment, UniversityAssessmentDetail, UniversityCourse, UniversityDetailGroup } from '@/types';

export const universitySemesters = [
  '2025-1', '2025-2', '2026-1', '2026-2', '2027-1', '2027-2',
  '2028-1', '2028-2', '2029-1', '2029-2', '2030-1',
];

export function currentUniversitySemester(date = new Date()) {
  return `${date.getFullYear()}-${date.getMonth() < 6 ? '1' : '2'}`;
}

export function universitySemesterRange(admissionYear: number, projectionYear: number | undefined, savedTerms: string[], currentYear = new Date().getFullYear()) {
  const savedYears = savedTerms.filter((term) => /^\d{4}-[12]$/.test(term)).map((term) => Number(term.slice(0, 4)));
  const first = Math.min(admissionYear, ...savedYears);
  const last = Math.min(9999, Math.max(admissionYear + 4, currentYear + 2, projectionYear ?? 0, ...savedYears));
  const terms = Array.from({ length: last - first + 1 }, (_, index) => first + index)
    .flatMap((year) => [`${year}-1`, `${year}-2`]);
  return [...new Set([...terms, ...savedTerms])].sort();
}

export interface TrackedCourse extends UniversityCourse {
  id: string;
  semester: string;
  curriculumId?: string;
  importedNote?: number;
  roundToTenth?: boolean;
  bonus?: number;
  planned?: boolean;
  hadAssessments?: boolean;
}

export interface UniversityCourseRow extends TrackedCourse {
  curriculum?: CurriculumCourse;
}

export function normalizeUniversityGrade(value: string): number | null {
  const text = value.trim();
  return parseGrade(/^\d{2}$/.test(text) ? String(Number(text) / 10) : text);
}

export function assessmentWeight(assessments: UniversityAssessment[]) {
  return assessments.reduce((sum, assessment) => sum + assessment.weight, 0);
}

export function validAssessmentWeight(weight: number) {
  return Math.abs(weight - 100) < 1e-8;
}

function weightedGrades(entries: { weight: number; grade: number | null }[]) {
  let sum = 0;
  let gradedWeight = 0;
  for (const { grade, weight } of entries) {
    if (grade === null || weight <= 0) continue;
    sum += grade * weight;
    gradedWeight += weight;
  }
  return { grade: gradedWeight ? sum / gradedWeight : null, gradedWeight };
}

export function detailGroupGrade(group: UniversityDetailGroup, partial = false): number | null {
  const values = group.entries.flatMap(({ value }) => value === null ? [] : [value]);
  if (!values.length) return null;
  if (group.method === 'points') {
    if (!group.target || group.target <= 0 || values.some((value) => value < 0)) return null;
    const points = values.reduce((sum, value) => sum + value, 0);
    return 1 + 6 * Math.min(points / group.target, 1);
  }
  if (values.some((value) => value < 1 || value > 7)) return null;
  if (group.method === 'mean') {
    return partial || values.length === group.entries.length
      ? values.reduce((sum, value) => sum + value, 0) / values.length
      : null;
  }
  const { grade, gradedWeight } = weightedGrades(group.entries.map(({ weight, value }) => ({ weight: weight ?? 0, grade: value })));
  const total = group.entries.reduce((sum, { weight }) => sum + (weight ?? 0), 0);
  return partial || (validAssessmentWeight(total) && validAssessmentWeight(gradedWeight)) ? grade : null;
}

export function assessmentDetailGrade(detail: UniversityAssessmentDetail, partial = false): number | null {
  const total = detail.groups.reduce((sum, group) => sum + group.weight, 0);
  const { grade, gradedWeight } = weightedGrades(detail.groups.map((group) => ({
    weight: group.weight, grade: detailGroupGrade(group, partial),
  })));
  if (grade === null || (!partial && (!validAssessmentWeight(total) || !validAssessmentWeight(gradedWeight)))) return null;
  return detail.roundToTenth ? Math.round(grade * 10 + 1e-8) / 10 : grade;
}

export function assessmentGrade(assessment: UniversityAssessment, assessments: UniversityAssessment[], partial = false): number | null {
  if (assessment.detail?.useResult) return assessmentDetailGrade(assessment.detail, partial);
  if (!assessment.averagedFrom) return assessment.grade;
  const parts = assessment.averagedFrom.flatMap((name) => {
    const item = assessments.find((entry) => entry.name === name);
    const grade = item?.detail?.useResult ? assessmentDetailGrade(item.detail, partial) : item?.grade;
    return grade == null ? [] : [grade];
  });
  if (!parts.length || (!partial && parts.length !== assessment.averagedFrom.length)) return null;
  return Math.floor(parts.reduce((sum, grade) => sum + grade, 0) * 10 / parts.length + 1e-8) / 10;
}

function roundCourseGrade(grade: number, course?: Pick<TrackedCourse, 'roundToTenth' | 'bonus'>) {
  if (!course?.roundToTenth) return Math.round(grade * 100 + 1e-8) / 100;
  const rounded = Math.round(grade * 10 + 1e-8) / 10;
  return Math.round((rounded + (course.bonus ?? 0)) * 10 + 1e-8) / 10;
}

export function finalCourseGrade(assessments: UniversityAssessment[], course?: Pick<TrackedCourse, 'roundToTenth' | 'bonus'>): number | null {
  if (!validAssessmentWeight(assessmentWeight(assessments))) return null;
  const weighted = assessments.map((item) => ({ weight: item.weight, grade: assessmentGrade(item, assessments) }));
  if (weighted.some(({ weight, grade }) => weight > 0 && grade === null)) return null;
  const { grade } = weightedGrades(weighted);
  return grade === null ? null : roundCourseGrade(grade, course);
}

export function courseProgress(course: UniversityCourseRow) {
  const { assessments } = course;
  const final = finalCourseGrade(assessments, course);
  const estimate = final === null
    ? weightedGrades(assessments.map((item) => ({ weight: item.weight, grade: assessmentGrade(item, assessments, true) })))
    : { grade: final, gradedWeight: 100 };
  const recorded = normalizeUniversityGrade(course.curriculum?.note ?? '') ?? course.importedNote ?? null;
  const tracking = assessments.length > 0 || course.hadAssessments === true;
  return {
    grade: tracking
      ? final ?? (estimate.grade === null ? null : roundCourseGrade(estimate.grade, course))
      : recorded,
    final,
    recorded,
    gradedWeight: estimate.gradedWeight,
    tracking,
  };
}

export function universityCourseRows(curriculum: CurriculumCourse[], tracked: TrackedCourse[], excludedIds: readonly string[] = []): UniversityCourseRow[] {
  const trackedByRow = new Map(tracked.map((course) => [course.curriculumId, course]));
  const curriculumIds = new Set(curriculum.map((course) => course.id));
  const excluded = new Set(excludedIds);
  const linked = curriculum.filter((row) => !excluded.has(row.id)).map((row): UniversityCourseRow => {
    const course = trackedByRow.get(row.id);
    return {
      ...course,
      id: course?.id ?? 'curriculum-' + row.id,
      curriculumId: row.id,
      curriculum: row,
      code: row.sigla,
      name: row.name,
      semester: row.semester,
      credits: row.credits,
      room: course?.room ?? '',
      color: course?.color ?? '#b7d7f5',
      assessments: course?.assessments ?? [],
    };
  });
  const independent = tracked.filter((course) => !course.curriculumId || !curriculumIds.has(course.curriculumId));
  return [...linked, ...independent];
}

export function creditWeightedAverage(courses: { grade: number | null; credits: number }[]): number | null {
  let points = 0;
  let credits = 0;
  for (const course of courses) {
    if (course.grade === null || course.credits <= 0) continue;
    points += course.grade * course.credits;
    credits += course.credits;
  }
  return credits ? points / credits : null;
}

export function semesterSummary(rows: UniversityCourseRow[], semester: string) {
  const throughSemester = rows.filter((row) => row.semester <= semester).map((row) => {
    const progress = courseProgress(row);
    return { ...row, ...progress, recorded: normalizeUniversityGrade(row.curriculum?.note ?? '') };
  });
  const current = throughSemester.filter((row) => row.semester === semester);
  const previousGrades = throughSemester.filter((row) => row.semester < semester).map((row) => ({
    credits: row.credits,
    grade: row.curriculum ? row.recorded : row.final ?? row.importedNote ?? null,
  }));
  const currentGrades = current.map((row) => ({
    credits: row.credits,
    grade: row.grade,
  }));

  return {
    takenCredits: current.filter((row) =>
      (row.curriculum ? row.curriculum.status !== 'Pendiente' : !row.planned) ||
      row.recorded !== null || row.assessments.length > 0
    ).reduce((sum, row) => sum + row.credits, 0),
    semesterAverage: creditWeightedAverage(currentGrades),
    previousPga: creditWeightedAverage(previousGrades),
    completedCredits: throughSemester.filter((row) =>
      row.curriculum ? row.curriculum.status === 'Cursado' || row.recorded !== null : row.final !== null || row.importedNote !== undefined
    ).reduce((sum, row) => sum + row.credits, 0),
    finalPga: creditWeightedAverage(throughSemester),
  };
}
