import { localBuscaCursosTerm } from '@/lib/buscacursos';
import { defaultScheduleFilters, restoreScheduleFilters } from '@/lib/schedule';
import type { ScheduleCourse, ScheduleFilters, SelectedSection } from '@/lib/schedule';
import { readStoredValue } from '@/lib/storage';

export interface Plan {
  courses: ScheduleCourse[];
  filters: ScheduleFilters;
}

export interface SavedSchedule {
  id: string;
  name: string;
  selection: SelectedSection[];
}

const legacyPlanKey = 'claudelendario-schedule-builder';
const legacyFavoritesKey = 'claudelendario-schedule-favorites';
const emptyPlan: Plan = { courses: [], filters: defaultScheduleFilters };

export const semesterPlanKey = (semester: string) => `${legacyPlanKey}:${semester}`;
export const semesterFavoritesKey = (semester: string) => `${legacyFavoritesKey}:${semester}`;

function legacyFallback(courses: ScheduleCourse[]) {
  const periods = new Set(courses.flatMap(({ sections }) =>
    sections.flatMap(({ source }) => source?.semester ? [source.semester] : [])));
  return periods.size === 1 ? [...periods][0] : localBuscaCursosTerm;
}

export function restoreSemesterPlan(semester: string): Plan {
  const scoped = readStoredValue<Plan | null>(semesterPlanKey(semester), null);
  const stored = scoped ?? readStoredValue(legacyPlanKey, emptyPlan);
  const fallback = scoped ? semester : legacyFallback(stored.courses);
  const courses = stored.courses.flatMap((course) => {
    const sections = course.sections.filter(({ source }) => (source?.semester || fallback) === semester);
    if (course.sections.length ? !sections.length : fallback !== semester) return [];
    return [{ ...course, sections, fixedNrc: sections.some(({ nrc }) => nrc === course.fixedNrc) ? course.fixedNrc : undefined }];
  });
  const filters = restoreScheduleFilters(scoped || courses.length || fallback === semester ? stored.filters : defaultScheduleFilters);
  if (filters.professorCourse && !courses.some(({ code }) => code === filters.professorCourse)) {
    return { courses, filters: { ...filters, professor: '', professorCourse: '' } };
  }
  return { courses, filters };
}

export function restoreSemesterFavorites(semester: string): SavedSchedule[] {
  const scoped = readStoredValue<SavedSchedule[] | null>(semesterFavoritesKey(semester), null);
  const favorites = scoped ?? readStoredValue<SavedSchedule[]>(legacyFavoritesKey, []);

  return favorites.flatMap((favorite) => {
    const fallback = scoped ? semester : legacyFallback(favorite.selection.map(({ section, course }) => ({ ...course, sections: [section] })));
    const selection = favorite.selection.filter(({ section }) => (section.source?.semester || fallback) === semester);
    return selection.length ? [{
      ...favorite,
      selection: selection.map((item) => ({ ...item, course: { ...item.course, sections: [item.section] } })),
    }] : [];
  });
}
