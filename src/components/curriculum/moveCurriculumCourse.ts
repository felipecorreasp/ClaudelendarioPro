import type { CurriculumCourse } from '@/types';

export interface CurriculumDestination {
  semester: string;
  anchorId?: string;
  after?: boolean;
}

export function moveCurriculumCourse<T extends CurriculumCourse>(courses: T[], id: string, destination: CurriculumDestination): T[] {
  const course = courses.find((item) => item.id === id);
  if (!course || course.outsidePlan || destination.anchorId === id) return courses;

  const remaining = courses.filter((item) => item.id !== id);
  const anchor = remaining.findIndex((item) =>
    item.id === destination.anchorId && item.semester === destination.semester && !item.outsidePlan);
  const last = remaining.reduce((position, item, index) =>
    item.semester === destination.semester && !item.outsidePlan ? index : position, -1);
  if (anchor < 0 && course.semester === destination.semester) return courses;
  const index = anchor >= 0 ? anchor + Number(Boolean(destination.after)) : last < 0 ? remaining.length : last + 1;
  const moved = course.semester === destination.semester ? course : { ...course, semester: destination.semester };
  remaining.splice(index, 0, moved);
  return remaining.every((item, position) => item === courses[position]) ? courses : remaining;
}
