import { universityWorkbook } from '@/data/mockData';
import type { UniversityGradeState } from '@/lib/mergeGradeImport';
import { assessmentDetailGrade, assessmentWeight } from '@/lib/universityGrades';
import type { TrackedCourse } from '@/lib/universityGrades';
import type { UniversityAssessment, UniversityAssessmentDetail, UniversityDetailGroup } from '@/types';

type SourceGroup = NonNullable<(typeof universityWorkbook)[string]>['groups'][number];

function sourceDetail(group: SourceGroup, method: UniversityDetailGroup['method'], target?: number): UniversityDetailGroup {
  return {
    name: group.name.replace(/ · Dinámica$/, ''),
    weight: group.weight ?? 100,
    method,
    target,
    entries: group.rows.map((row) => ({
      name: /^\d+$/.test(row.label) ? group.name.split(' ')[0] + ' ' + row.label : row.label,
      value: method === 'points' ? typeof row.points === 'number' ? row.points : null : row.grade ?? null,
      weight: row.weight,
    })),
  };
}

function attachDetail(assessment: UniversityAssessment, groups: UniversityDetailGroup[], roundToTenth = false) {
  if (assessment.detail || !groups.length) return assessment;
  const detail: UniversityAssessmentDetail = { groups, roundToTenth, useResult: false };
  const result = assessmentDetailGrade(detail);
  detail.useResult = result !== null && assessment.grade !== null && Math.abs(result - assessment.grade) < 1e-8;
  return { ...assessment, detail };
}

function consolidateEqualControls(assessments: UniversityAssessment[]): UniversityAssessment[] {
  const controls = assessments.filter(({ name, weight, detail }) => /^Control ([1-9]|10)$/.test(name) && weight === 1.5 && !detail);
  if (controls.length !== 10 || new Set(controls.map(({ name }) => name)).size !== 10 || assessments.some(({ name }) => name === 'Controles')) {
    return assessments;
  }
  const summary: UniversityAssessment = {
    name: 'Controles',
    weight: assessmentWeight(controls),
    grade: null,
    detail: {
      useResult: true,
      groups: [{ name: 'Controles', weight: 100, method: 'mean', entries: controls.map(({ name, grade }) => ({ name, value: grade })) }],
    },
  };
  if (assessmentDetailGrade(summary.detail!) === null || controls.some(({ grade }) => grade === null)) return assessments;
  return assessments.flatMap((item) => item === controls[0] ? [summary] : controls.includes(item) ? [] : [item]);
}

function seedCourse(course: TrackedCourse): TrackedCourse {
  if (course.id === 'excel-ics1513') return { ...course, assessments: consolidateEqualControls(course.assessments) };
  const groups = universityWorkbook[course.semester]?.groups ?? [];
  const labs = ['excel-ice1514', 'excel-fis1523', 'excel-fis1533'];
  if (labs.includes(course.id)) {
    const labGroups = groups.filter((group) => /^(Informes Lab|Controles Lab|Evaluación de pares)/.test(group.name));
    const workshops = groups.find((group) => group.name === 'Talleres ICE');
    return { ...course, assessments: course.assessments.map((assessment) => {
      if (assessment.name === 'Laboratorio' && labGroups.length === 3) {
        return attachDetail(assessment, labGroups.map((group) => sourceDetail(group, 'mean')), true);
      }
      if (assessment.name === 'Talleres' && course.id === 'excel-ice1514' && workshops) {
        return attachDetail(assessment, [sourceDetail(workshops, 'mean')], true);
      }
      return assessment;
    }) };
  }
  if (course.id === 'excel-ics1113') {
    const controls = groups.find((group) => group.name === 'Controles Opti');
    const project = groups.find((group) => group.name === 'Proyecto Opti');
    return { ...course, assessments: course.assessments.map((assessment) => {
      if (assessment.name === 'Controles' && controls) return attachDetail(assessment, [sourceDetail(controls, 'points', 20)]);
      if (assessment.name === 'Proyecto' && project) return attachDetail(assessment, [sourceDetail(project, 'weighted')]);
      return assessment;
    }) };
  }
  return course;
}

export function seedUniversityDetails(state: UniversityGradeState): UniversityGradeState {
  if (state.detailsReady) return state;
  return { ...state, detailsReady: true, tracked: state.showWorkbook ? state.tracked.map(seedCourse) : state.tracked };
}
