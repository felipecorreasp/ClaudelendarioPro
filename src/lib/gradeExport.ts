import type { ExportRows } from './exportFiles';
import { informativeLabel, mean, periodAverage, periodLabels, semesterGrade, semesters } from './schoolGrades';
import type { Level, Period, SchoolYear } from './schoolGrades';
import { assessmentGrade, courseProgress, detailGroupGrade, semesterSummary } from './universityGrades';
import type { UniversityCourseRow } from './universityGrades';

interface SchoolExportCourse {
  name: string;
  calendarYear?: number;
  level?: Level;
  grades: SchoolYear;
}

export function schoolGradeRows(courses: SchoolExportCourse[], selected: Period): ExportRows {
  const rows: ExportRows = [['Curso', 'Año', 'Nivel', 'Período', 'Asignatura', 'Área', 'Profesor',
    'Tipo', 'Evaluación', 'Informativa', 'Peso de asignatura', 'Nota',
    'Promedio de asignatura', 'Promedio de curso', 'Nota o promedio oficial']];
  const periods = selected === 'annual' ? [...semesters, 'annual' as const] : [selected];
  for (const { name, calendarYear, level, grades } of courses) {
    for (const period of periods) {
      const prefix = [name, calendarYear, level, periodLabels[period]];
      const average = periodAverage(grades.subjects, period);
      for (const subject of grades.subjects) {
        const row = [...prefix, subject.name, subject.area, subject.teacher];
        const subjectAverage = period === 'annual'
          ? mean(semesters.flatMap((term) => {
            const grade = semesterGrade(subject[term]);
            return grade === null ? [] : [grade];
          }))
          : semesterGrade(subject[period]);
        const recorded = subject.reportCard?.[period];
        rows.push([...row, 'Resumen de asignatura', null, null, subject.weight, null, subjectAverage, null, recorded]);
        if (period === 'annual') continue;
        subject[period].forEach((note, index) => {
          rows.push([...row, 'Evaluación', subject.evaluationNames?.[period]?.[index] || `Nota ${index + 1}`,
            informativeLabel(subject.informativeGroups?.[period]?.[index] ?? 0), subject.weight, note]);
        });
      }
      if (period !== 'annual') {
        for (const removed of grades.removedGrades ?? []) {
          if (removed.semester !== period) continue;
          rows.push([...prefix, removed.subject, null, null, 'Evaluación eliminada', removed.evaluation, null, null, removed.grade]);
        }
      }
      rows.push([...prefix, null, null, null, 'Resumen de curso', null, null, null, null, null, average,
        period === 'annual' ? grades.recordedAverage : null]);
    }
  }
  return rows;
}

export function universityGradeRows(courses: UniversityCourseRow[]): ExportRows {
  const rows: ExportRows = [['Semestre', 'Sigla', 'Ramo', 'Créditos', 'Tipo', 'Evaluación', 'Grupo', 'Parcial',
    'Ponderación evaluación (%)', 'Ponderación grupo (%)', 'Ponderación parcial (%)',
    'Nota', 'Puntos', 'Meta de puntos', 'Promedio del ramo', 'Nota final calculada', 'Nota registrada', 'Promedio semestral']];
  const periods = [...new Set(courses.map(({ semester }) => semester))].sort();
  for (const period of periods) {
    for (const course of courses.filter(({ semester }) => semester === period)) {
      const prefix = [course.semester, course.code, course.name, course.credits];
      const { grade, final, recorded } = courseProgress(course);
      rows.push([...prefix, 'Resumen de ramo', null, null, null, null, null, null, null, null, null, grade, final, recorded]);
      for (const assessment of course.assessments) {
        const base = [...prefix, 'Evaluación', assessment.name];
        rows.push([...base, null, null, assessment.weight, null, null, assessmentGrade(assessment, course.assessments, true)]);
        for (const group of assessment.detail?.groups ?? []) {
          rows.push([...prefix, 'Grupo de evaluación', assessment.name, group.name, null,
            assessment.weight, group.weight, null, detailGroupGrade(group, true), null, group.target]);
          for (const entry of group.entries) {
            const points = group.method === 'points';
            rows.push([...prefix, 'Nota parcial', assessment.name, group.name, entry.name,
              assessment.weight, group.weight, entry.weight, points ? null : entry.value, points ? entry.value : null, group.target]);
          }
        }
      }
    }
    rows.push([period, null, null, null, 'Resumen semestral', ...Array<null>(12).fill(null), semesterSummary(courses, period).semesterAverage]);
  }
  return rows;
}
