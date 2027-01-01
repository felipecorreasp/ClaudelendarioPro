type Rule = (value: unknown) => boolean;
type Shape = Record<string, Rule>;

export function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

const text: Rule = (value) => typeof value === 'string';
const number: Rule = (value) => typeof value === 'number' && Number.isFinite(value);
const bool: Rule = (value) => typeof value === 'boolean';
const oneOf = (...choices: unknown[]): Rule => (value) => choices.includes(value);
const array = (item: Rule): Rule => (value) => Array.isArray(value) && value.every(item);
const nullable = (rule: Rule): Rule => (value) => value === null || rule(value);
const dict = (item: Rule): Rule => (value) => isRecord(value) && Object.values(value).every(item);
const object = (required: Shape, optional: Shape = {}): Rule => (value) => isRecord(value)
  && Object.entries(required).every(([key, rule]) => rule(value[key]))
  && Object.entries(optional).every(([key, rule]) => !(key in value) || rule(value[key]));
const hex: Rule = (value) => typeof value === 'string' && /^#[\da-f]{6}$/i.test(value);
const color = oneOf('blue', 'coral', 'yellow', 'mint', 'lavender');
const clock: Rule = (value) => typeof value === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
const date: Rule = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
  && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
const moment: Rule = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value) && Number.isFinite(Date.parse(value));
const eventDate: Rule = (value) => object({ date })(value) || object({ dateTime: moment, timeZone: text })(value);

const event = object({
  id: text, title: text, date, start: clock, end: clock, category: oneOf('Clases', 'Evaluaciones', 'Personal'), color,
}, {
  location: text, googleEventId: text, googleCalendarOwnerId: text,
  task: object({ duration: number, completed: bool, colorId: text }),
  details: object({
    id: text, summary: text, start: eventDate, end: eventDate, colorId: text, recurrence: array(text), transparency: oneOf('opaque', 'transparent'),
    reminders: object({ useDefault: bool, overrides: array(object({ method: oneOf('popup'), minutes: number })) }),
  }, { location: text, description: text }),
});

const curriculum = array(object({
  id: text, sigla: text, name: text, credits: number, semester: text, block: text, note: text,
  status: oneOf('Cursado', 'En curso', 'Pendiente'),
}, { outsidePlan: bool, prerequisites: text }));
const categories = array(object({
  id: text, name: text, color: hex, unit: oneOf('courses', 'credits'), target: nullable(number),
}));
const assessment = object({ name: text, weight: number, grade: nullable(number) }, {
  averagedFrom: array(text),
  detail: object({ useResult: bool, groups: array(object({
    name: text, weight: number, method: oneOf('mean', 'weighted', 'points'),
    entries: array(object({ name: text, value: nullable(number) }, { weight: number })),
  }, { target: number })) }, { roundToTenth: bool }),
});
const tracked = array(object({
  id: text, semester: text, name: text, code: text, credits: number, room: text, color: text, assessments: array(assessment),
}, { curriculumId: text, importedNote: number, roundToTenth: bool, bonus: number, planned: bool, hadAssessments: bool }));
const subject = object({
  name: text, teacher: text, color: text, weight: number, firstSemester: array(number), secondSemester: array(number),
}, { area: text, reportCard: dict(number), evaluationNames: dict(array(text)), informativeGroups: dict(array(number)) });
const schoolYear = object({ subjects: array(subject) }, {
  recordedAverage: number,
  removedGrades: array(object({ subject: text, semester: oneOf('firstSemester', 'secondSemester'), grade: number }, { evaluation: text })),
  informativeCounts: dict(number), informativeWidths: dict(array(number)), workbookLayoutApplied: bool,
});
const schoolSchedule = object({ days: array(array(object({
  id: text, title: text, kind: oneOf('Clase', 'Jefatura', 'Estudio', 'Misa', 'Recreo', 'Almuerzo'), start: clock, end: clock,
}, { room: text }))) });

const section = object({
  nrc: text, number: text, professor: text, campus: text, credits: number,
  meetings: array(object({ type: text, modules: text, room: text })),
}, { needsScheduleReview: bool, excluded: bool, source: object({ semester: text, offered: nullable(number), available: nullable(number) }) });
const scheduleCourse = object({ code: text, name: text, sections: array(section) }, { fixedNrc: text });
const schedulePlan = object({ courses: array(scheduleCourse), filters: object({}, {
  allowedOverlaps: array(text), freeDays: array(text), avoidedModules: array(text), freeLunch: bool,
  campus: text, professor: text, professorCourse: text, noOverlap: bool,
}) });
const favorites = array(object({ id: text, name: text, selection: array(object({
  course: scheduleCourse, section,
  blocks: array(object({ day: oneOf('L', 'M', 'W', 'J', 'V', 'S'), module: oneOf('1','2','3','4','5','6','7','8','9','ALM'), type: text, room: text })),
})) }));

const studyState = object({
  settings: object({
    intensity: oneOf('Tranquilo', 'Normal', 'Intenso'), start: clock, end: clock, freeDays: array(number),
    priorities: text, reminders: bool, volume: number,
  }, { sharing: object({ streak: bool, minutes: bool, achievements: bool }) }),
  tasks: array(object({ id: text, title: text, minutes: number, due: text, done: bool })),
  fixedBlocks: array(object({ id: text, title: text, weekday: number, start: clock, end: clock })),
  sessions: array(object({ id: text, startedAt: number, minutes: number })),
  tiredDays: array(text),
  timer: nullable(object({
    id: text, label: text, phase: oneOf('focus', 'break', 'confirm'), duration: number, remaining: number,
    deadline: nullable(number), startedAt: nullable(number),
  })),
}, { studyBlockOverrides: dict(nullable(event)) });

const scoreMode = oneOf('score', 'correct', 'wrong');
const attempt = object({
  id: text, name: text, date, venue: oneOf('', 'Colegio', 'Preuniversitario', 'Universidad', 'Otro'),
  included: bool, results: dict(object({ mode: scoreMode, value: number }, { omitted: number })),
});

const validators: Record<string, Rule> = {
  'academic-mode': oneOf('school', 'university'),
  preferences: object({ theme: oneOf('light', 'dark'), palette: oneOf('clean', 'classic', 'custom'), customAccent: hex, celebration: bool },
    { calendarColors: object({}, { blue: hex, coral: hex, yellow: hex, mint: hex, lavender: hex }) }),
  events: array(event),
  'hidden-calendar-categories': array(oneOf('Clases', 'Evaluaciones', 'Personal')),
  curriculum: curriculum,
  'curriculum-excel-v1': nullable(curriculum),
  'curriculum-reference': text,
  'university-state-v2': nullable(object({ curriculum, tracked, showWorkbook: bool }, { detailsReady: bool, curriculumCategories: categories })),
  'university-grades': tracked,
  'university-grades-excel-v1': nullable(tracked),
  'school-courses-v1': nullable(array(object({ id: text, name: text, grades: schoolYear }, { level: text, calendarYear: nullable(number) }))),
  'school-grades-excel-v1': nullable(dict(schoolYear)),
  'school-selected-course-v1': text,
  'school-schedule-v1': nullable(schoolSchedule),
  'school-timetables-v1': object({ currentCourseId: nullable(text), byCourse: dict(schoolSchedule) }, { importedPrevious: bool }),
  'schedule-builder': schedulePlan,
  'schedule-favorites': favorites,
  'study-v1': studyState,
  'paes-simulation': object({ scores: dict(nullable(number)), group: oneOf('A', 'B', 'C'), nemGrade: nullable(number), nemScore: nullable(number) },
    { entries: dict(object({ mode: scoreMode, value: text, omitted: text })) }),
  'paes-weights': dict(dict(nullable(number))),
  'paes-attempts': array(attempt),
};

export function backupValueRule(key: string): Rule | undefined {
  const scoped = /^(schedule-(?:builder|favorites)):\d{4}-[123]$/.exec(key);
  if (scoped) return validators[scoped[1]];
  if (/^university-goal-v1:.+$/.test(key)) return number;
  return Object.prototype.hasOwnProperty.call(validators, key) ? validators[key] : undefined;
}
