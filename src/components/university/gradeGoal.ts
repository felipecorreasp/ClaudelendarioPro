import { assessmentGrade, assessmentWeight, finalCourseGrade, validAssessmentWeight } from '@/lib/universityGrades';
import type { TrackedCourse } from '@/lib/universityGrades';
import type { UniversityAssessment } from '@/types';

type GradeCourse = Pick<TrackedCourse, 'assessments' | 'bonus'>;
type WeightedGrade = { weight: number; grade: number };

interface PendingGrade {
  index: number;
  name: string;
  weight: number;
  minimum: number | null;
  maximum: number | null;
  computed: boolean;
  tenths: boolean;
}

function completeAt(assessments: UniversityAssessment[], grade: 1 | 7): UniversityAssessment[] {
  return assessments.map((assessment) => {
    if (!assessment.detail?.useResult) {
      return assessment.averagedFrom || assessment.grade !== null ? assessment : { ...assessment, grade };
    }
    return {
      ...assessment,
      detail: {
        ...assessment.detail,
        groups: assessment.detail.groups.map((group) => {
          const endpoint = group.method === 'points' ? (grade === 1 ? 0 : group.target ?? 0) : grade;
          return { ...group, entries: group.entries.map((entry) => ({ ...entry, value: entry.value ?? endpoint })) };
        }),
      },
    };
  });
}

export function goalCalculator(course: GradeCourse) {
  const { assessments, bonus } = course;
  const completed: WeightedGrade[] = [];
  const pending: PendingGrade[] = [];
  const lower = completeAt(assessments, 1);
  const upper = completeAt(assessments, 7);
  assessments.forEach((assessment, index) => {
    if (assessment.weight <= 0) return;
    const grade = assessmentGrade(assessment, assessments);
    if (grade !== null) {
      completed.push({ weight: assessment.weight, grade });
      return;
    }
    const computed = Boolean(assessment.averagedFrom || assessment.detail?.useResult);
    pending.push({
      index, name: assessment.name, weight: assessment.weight, computed,
      tenths: Boolean(assessment.averagedFrom || (assessment.detail?.useResult && assessment.detail.roundToTenth)),
      minimum: assessmentGrade(lower[index], lower),
      maximum: assessmentGrade(upper[index], upper),
    });
  });

  const completedWeight = completed.reduce((total, item) => total + item.weight, 0);
  const pendingWeight = pending.reduce((total, item) => total + item.weight, 0);
  const total = assessmentWeight(assessments);
  const valid = assessments.every(({ weight }) => Number.isFinite(weight) && weight >= 0) && validAssessmentWeight(total);
  const unresolved = pending.filter(({ minimum, maximum }) => minimum === null || maximum === null);

  function project(values: (number | null)[]) {
    if (!valid || values.length !== pending.length) return null;
    const result = finalCourseGrade([
      ...completed.map((item) => ({ name: '', ...item })),
      ...pending.map(({ name, weight }, index) => ({ name, weight, grade: values[index] })),
    ], { roundToTenth: true, bonus });
    return result === null ? null : Math.min(7, Math.max(1, result));
  }

  const minimum = project(pending.map((item) => item.minimum));
  const maximum = project(pending.map((item) => item.maximum));
  return { completedWeight, pendingWeight, pending, total, valid, unresolved, project, minimum, maximum };
}

export function minimumPendingGrade(calculator: ReturnType<typeof goalCalculator>, target: number) {
  const { pending, project, minimum, maximum } = calculator;
  if (!pending.length || minimum === null || maximum === null || minimum >= target || maximum < target) return null;
  const meetsGoal = (average: number) => (project(pending.map(() => average)) ?? 0) >= target;
  let low = 1;
  let high = 7;
  for (let index = 0; index < 48; index++) {
    const middle = (low + high) / 2;
    if (meetsGoal(middle)) high = middle;
    else low = middle;
  }
  const safeAt = (precision: number) => {
    const candidate = Math.round(high * precision);
    return (meetsGoal(candidate / precision) ? candidate : candidate + 1) / precision;
  };
  return { threshold: high, hundredths: safeAt(100), tenths: safeAt(10) };
}
