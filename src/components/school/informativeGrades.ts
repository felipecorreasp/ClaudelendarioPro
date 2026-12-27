import { informativeNotes, mean, semesterBreakdown } from '@/lib/schoolGrades';
import type { SchoolYear, Semester, Subject } from '@/lib/schoolGrades';

function roundInformative(grade: number | null): number | null {
  return grade === null ? null : Math.round(grade * 10 + 1e-10) / 10;
}

export const formatInformative = (grade: number | null) => grade === null ? '—'
  : grade.toLocaleString('es-CL', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export function informativeAverage(grades: number[]) {
  return roundInformative(mean(grades));
}

function roundedNotes(subject: Subject, semester: Semester, group: number): number[] {
  const notes = informativeNotes(subject, semester, group);
  const average = informativeAverage(notes.map(({ grade }) => grade));
  return average === null ? [] : notes.map(() => average);
}

export function informativeAreaAverage(subjects: Subject[], semester: Semester, group: number) {
  return informativeAverage(subjects.flatMap((subject) => roundedNotes(subject, semester, group)));
}

export function informativeStudentAverage(subjects: Subject[], semester: Semester, group: number) {
  const projected = subjects.map((subject) => ({ ...subject, [semester]: roundedNotes(subject, semester, group) }));
  const units = semesterBreakdown(projected, semester);
  const weight = units.reduce((sum, unit) => sum + unit.weight, 0);
  return weight ? roundInformative(units.reduce((sum, unit) => sum + (roundInformative(unit.average) ?? 0) * unit.weight, 0) / weight) : null;
}

export function informativeWidths(year: SchoolYear, semester: Semester) {
  return Array.from({ length: year.informativeCounts?.[semester] ?? 3 }, (_, index) => Math.max(
    year.informativeWidths?.[semester]?.[index] ?? 4,
    ...year.subjects.map((subject) => informativeNotes(subject, semester, index + 1).length),
  ));
}

function withLayout(year: SchoolYear, semester: Semester, widths: number[], subjects = year.subjects): SchoolYear {
  return {
    ...year,
    subjects,
    informativeCounts: { ...year.informativeCounts, [semester]: widths.length },
    informativeWidths: { ...year.informativeWidths, [semester]: widths },
  };
}

export function addInformative(year: SchoolYear, semester: Semester) {
  return withLayout(year, semester, [...informativeWidths(year, semester), 4]);
}

export function removeInformative(year: SchoolYear, semester: Semester, group: number) {
  const widths = informativeWidths(year, semester);
  if (group < 1 || group > widths.length) return year;
  const subjects = year.subjects.map((subject) => {
    const previous = subject.informativeGroups?.[semester];
    if (!previous) return subject;
    return {
      ...subject,
      informativeGroups: {
        ...subject.informativeGroups,
        [semester]: previous.map((entry) => entry === group ? 0 : entry > group ? entry - 1 : entry),
      },
    };
  });
  return withLayout(year, semester, widths.filter((_, index) => index !== group - 1), subjects);
}

export function addInformativeColumn(year: SchoolYear, semester: Semester, group: number) {
  const widths = informativeWidths(year, semester);
  if (group < 1 || group > widths.length) return year;
  widths[group - 1]++;
  return withLayout(year, semester, widths);
}

export function removeInformativeColumn(year: SchoolYear, semester: Semester, group: number, column: number) {
  const widths = informativeWidths(year, semester);
  const width = widths[group - 1];
  if (width === undefined || width <= 1 || column < 0 || column >= width) return year;
  const subjects = year.subjects.map((subject) => {
    const note = informativeNotes(subject, semester, group)[column];
    if (!note) return subject;
    return {
      ...subject,
      informativeGroups: {
        ...subject.informativeGroups,
        [semester]: subject[semester].map((_, index) => index === note.index ? 0 : subject.informativeGroups?.[semester]?.[index] ?? 0),
      },
    };
  });
  widths[group - 1]--;
  return withLayout(year, semester, widths, subjects);
}
