import { useEffect, useState } from 'react';
import { hasLocalBuscaCursos, loadLocalCourses, normalizeLookup } from '@/lib/buscacursos';
import type { OfficialCourse } from '@/lib/buscacursos';

export type LocalCourseCatalog =
  | { status: 'loading' | 'unavailable' | 'error' }
  | { status: 'ready'; courses: OfficialCourse[] };

export function useLocalCourseCatalog(semester: string): LocalCourseCatalog {
  const [loaded, setLoaded] = useState<{ semester: string; courses: OfficialCourse[] | null }>();

  useEffect(() => {
    if (!hasLocalBuscaCursos(semester)) return;
    let current = true;
    void loadLocalCourses(semester).then((courses) => {
      if (current) setLoaded({ semester, courses });
    }).catch(() => {
      if (current) setLoaded({ semester, courses: null });
    });
    return () => { current = false; };
  }, [semester]);

  if (!hasLocalBuscaCursos(semester)) return { status: 'unavailable' };
  if (loaded?.semester !== semester) return { status: 'loading' };
  return loaded.courses ? { status: 'ready', courses: loaded.courses } : { status: 'error' };
}

export interface CourseSuggestion {
  course: OfficialCourse;
  section?: OfficialCourse['secciones'][number];
}

const maxSuggestions = 12;
const byCourseCode = new Intl.Collator('es-CL', { numeric: true });

export function findCourseSuggestions(courses: OfficialCourse[], query: string): CourseSuggestion[] {
  const text = normalizeLookup(query).replace(/\s+/g, ' ');
  if (!text) return [];
  const numeric = /^\d+$/.test(text);
  const matches = new Map<string, CourseSuggestion & { rank: number }>();
  for (const course of courses) {
    const code = normalizeLookup(course.sigla);
    const name = normalizeLookup(course.nombre).replace(/\s+/g, ' ');
    const section = numeric
      ? course.secciones.find(({ nrc }) => nrc === text) ?? course.secciones.find(({ nrc }) => nrc.startsWith(text))
      : undefined;
    let rank: number;
    if (code.startsWith(text)) rank = 0;
    else if (code.includes(text)) rank = 1;
    else if (name.includes(text)) rank = 2;
    else if (section) rank = 3;
    else continue;

    const previous = matches.get(code);
    if (!previous || rank < previous.rank || (section?.nrc === text && previous.section?.nrc !== text)) {
      matches.set(code, { course, section, rank });
    }
  }
  return [...matches.values()].sort((left, right) => left.rank - right.rank
    || Number(right.section?.nrc === text) - Number(left.section?.nrc === text)
    || byCourseCode.compare(left.course.sigla, right.course.sigla)).slice(0, maxSuggestions);
}
