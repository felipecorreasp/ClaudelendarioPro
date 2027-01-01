import type { CurriculumCategory, CurriculumCourse } from '@/types';

export const uncategorized: CurriculumCategory = {
  id: 'uncategorized', name: 'Sin categoría', color: '#878782', unit: 'courses', target: null,
};

export const defaultCategories: CurriculumCategory[] = [
  { id: 'common', name: 'Plan Común', color: '#5b9bd5', unit: 'courses', target: null },
  { id: 'major', name: 'Major', color: '#dc6558', unit: 'courses', target: null },
  { id: 'minor', name: 'Minor', color: '#4c9e73', unit: 'courses', target: null },
  { id: 'ofg', name: 'OFG', color: '#bd9223', unit: 'courses', target: null },
  { id: 'title', name: 'Título', color: '#9476cc', unit: 'courses', target: null },
  { id: 'requirements', name: 'Requisitos', color: '#878782', unit: 'courses', target: null },
];

export function categoryNameKey(value: string) {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').trim().replace(/\s+/g, ' ').toLocaleLowerCase('es');
}

const legacyNames = new Map([
  ['plan comun y fundamentos de ingenieria', 'common'], ['formacion general (ofg)', 'ofg'],
  ['formacion general', 'ofg'], ['cursos titulo', 'title'], ['requisitos adicionales y practicas', 'requirements'],
]);

export function findCategory(categories: readonly CurriculumCategory[], value: string) {
  const key = categoryNameKey(value);
  if (key === categoryNameKey(uncategorized.name) || key === uncategorized.id) return uncategorized;
  return categories.find(({ id }) => id === value || id === key)
    ?? categories.find(({ name }) => categoryNameKey(name) === key)
    ?? categories.find(({ id }) => id === legacyNames.get(key));
}

export function removeCurriculumCategory(courses: CurriculumCourse[], categories: CurriculumCategory[], id: string, replacement: string) {
  const remaining = categories.filter((category) => category.id !== id);
  const destination = remaining.some((category) => category.id === replacement) ? replacement : uncategorized.id;
  return {
    curriculum: courses.map((course) => course.block === id ? { ...course, block: destination } : course),
    curriculumCategories: remaining,
  };
}

export function createCategory(name: string, id = 'category-' + crypto.randomUUID()): CurriculumCategory {
  return { id, name, color: '#5b9bd5', unit: 'courses', target: null };
}

export function categoryProgress(category: CurriculumCategory, courses: readonly CurriculumCourse[]) {
  const measure = (course: CurriculumCourse) => category.unit === 'credits' ? course.credits : 1;
  let total = 0;
  let completed = 0;
  for (const course of courses) {
    const amount = measure(course);
    total += amount;
    if (course.status === 'Cursado') completed += amount;
  }
  const target = category.target ?? total;
  return { completed, target, percent: target > 0 ? Math.min(100, completed / target * 100) : 0 };
}
