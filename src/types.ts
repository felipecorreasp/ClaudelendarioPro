export type Page = 'calendar' | 'school-grades' | 'school-schedule' | 'paes' | 'university-grades' | 'curriculum'
  | 'schedule' | 'progress' | 'friends' | 'settings';
export type AcademicMode = 'school' | 'university';
export type CalendarViewMode = 'day' | 'week' | 'month';
export type Theme = 'light' | 'dark';
export type Palette = 'clean' | 'classic' | 'custom';

export interface CalendarEvent {
  id: string;
  title: string;
  date: string;
  start: string;
  end: string;
  location?: string;
  googleEventId?: string;
  googleCalendarOwnerId?: string;
  category: 'Clases' | 'Evaluaciones' | 'Personal';
  color: 'blue' | 'coral' | 'yellow' | 'mint' | 'lavender';
}

export interface SchoolSubject {
  name: string;
  teacher: string;
  color: string;
  firstSemester: number[];
  secondSemester: number[];
  weight: number;
}

export interface UniversityAssessment {
  name: string;
  weight: number;
  grade: number | null;
  averagedFrom?: string[];
  detail?: UniversityAssessmentDetail;
}

export interface UniversitySubgrade {
  name: string;
  value: number | null;
  weight?: number;
}

export interface UniversityDetailGroup {
  name: string;
  weight: number;
  method: 'mean' | 'weighted' | 'points';
  target?: number;
  entries: UniversitySubgrade[];
}

export interface UniversityAssessmentDetail {
  useResult: boolean;
  roundToTenth?: boolean;
  groups: UniversityDetailGroup[];
}

export interface UniversityCourse {
  name: string;
  code: string;
  credits: number;
  room: string;
  color: string;
  assessments: UniversityAssessment[];
}

export type CurriculumStatus = 'Cursado' | 'En curso' | 'Pendiente';
export type CurriculumBlock = string;

export interface CurriculumCategory {
  id: CurriculumBlock;
  name: string;
  color: string;
  unit: 'courses' | 'credits';
  target: number | null;
}

export interface CurriculumCourse {
  id: string;
  sigla: string;
  name: string;
  credits: number;
  status: CurriculumStatus;
  note: string;
  semester: string;
  block: CurriculumBlock;
  outsidePlan?: boolean;
}

export interface UserPreferences {
  theme: Theme;
  palette: Palette;
  customAccent: string;
  celebration: boolean;
  calendarColors?: Partial<Record<CalendarEvent['color'], string>>;
}
