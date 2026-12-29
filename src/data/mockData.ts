import type { CalendarEvent, CurriculumBlock, CurriculumCourse, CurriculumStatus } from '@/types';
import type { Level, SchoolYear, Semester } from '@/lib/schoolGrades';
import type { TrackedCourse } from '@/lib/universityGrades';

const legacyCalendarDemoEvents: CalendarEvent[] = [
  { id: 'event-1', title: 'Clase de Cálculo I', date: '2026-12-21', start: '08:30', end: '10:00', location: 'Edificio San Agustín · 203', category: 'Clases', color: 'blue' },
  { id: 'event-2', title: 'Control de Lectura', date: '2026-12-22', start: '11:00', end: '12:00', location: 'Sala 14', category: 'Evaluaciones', color: 'coral' },
  { id: 'event-3', title: 'Clase de Física', date: '2026-12-23', start: '10:15', end: '12:00', location: 'Laboratorio 2', category: 'Clases', color: 'mint' },
  { id: 'event-4', title: 'Entrenamiento vóleibol', date: '2026-12-23', start: '18:00', end: '19:30', location: 'Gimnasio Oriente', category: 'Personal', color: 'yellow' },
  { id: 'event-5', title: 'Entrega proyecto Historia', date: '2026-12-24', start: '23:59', end: '23:59', location: 'Aula virtual', category: 'Evaluaciones', color: 'coral' },
  { id: 'event-7', title: 'Clase de Cálculo I', date: '2026-12-28', start: '08:30', end: '10:00', location: 'Edificio San Agustín · 203', category: 'Clases', color: 'blue' },
  { id: 'event-8', title: 'Prueba M1', date: '2026-12-29', start: '09:00', end: '11:00', location: 'Sala 7', category: 'Evaluaciones', color: 'coral' },
];

export const initialEvents: CalendarEvent[] = [
  { id: 'event-6', title: 'Navidad · descanso', date: '2026-12-25', start: '12:00', end: '13:00', category: 'Personal', color: 'lavender' },
];

export function removeCalendarDemoEvents(events: CalendarEvent[]) {
  return events.filter((event) => !legacyCalendarDemoEvents.some((demo) =>
    Object.keys(event).length === Object.keys(demo).length &&
    Object.entries(demo).every(([key, value]) => event[key as keyof CalendarEvent] === value)));
}

// Notas Colegio.xlsx · Colegio
export const importedSchoolYears: Record<Level, SchoolYear> = {
  "5° Básico": {
    informativeWidths: {"firstSemester": [5, 5, 5], "secondSemester": [5, 5, 7]},
    informativeCounts: {"firstSemester": 3, "secondSemester": 3},
    recordedAverage: 6.8,
    subjects: [
      {"name": "Religión", "teacher": "", "color": "#b7d7f5", "weight": 1, "firstSemester": [7.0, 7.0, 6.5, 7.0, 7.0, 7.0, 5.7, 7.0, 5.3, 7.0], "secondSemester": [7.0, 7.0, 7.0, 6.4, 7.0, 7.0, 7.0, 7.0, 7.0], "reportCard": {"firstSemester": 6.7, "secondSemester": 6.9, "annual": 6.8}, "informativeGroups": {"firstSemester": [1, 1, 1, 1, 2, 2, 2, 3, 3, 3], "secondSemester": [1, 1, 2, 2, 2, 3, 3, 3, 3]}},
      {"name": "Lenguaje y Comunicación", "teacher": "", "color": "#f7c5ba", "weight": 1, "firstSemester": [6.5, 6.8, 6.6, 6.2, 6.8, 5.8, 6.7, 6.7, 6.8, 6.8], "secondSemester": [6.4, 5.8, 6.0, 6.7, 6.4, 7.0, 6.8, 6.5, 7.0, 7.0, 7.0], "reportCard": {"firstSemester": 6.6, "secondSemester": 6.6, "annual": 6.6}, "informativeGroups": {"firstSemester": [1, 1, 2, 2, 2, 3, 3, 3, 3, 3], "secondSemester": [1, 1, 2, 2, 3, 3, 3, 3, 3, 3, 3]}},
      {"name": "Matemáticas", "teacher": "", "color": "#b9e4cf", "weight": 1, "firstSemester": [6.9, 6.7, 7.0, 7.0, 7.0, 5.4, 7.0, 7.0, 6.4, 7.0, 5.7, 7.0], "secondSemester": [7.0, 6.6, 6.9, 6.6, 6.4, 6.7, 6.5, 6.1, 6.1, 7.0, 7.0], "reportCard": {"firstSemester": 6.8, "secondSemester": 6.6, "annual": 6.7}, "informativeGroups": {"firstSemester": [1, 1, 1, 1, 2, 2, 2, 3, 3, 3, 3, 3], "secondSemester": [1, 1, 1, 2, 2, 3, 3, 3, 3, 3, 3]}},
      {"name": "Ciencias Naturales", "teacher": "", "color": "#d9cdf7", "weight": 1, "firstSemester": [6.6, 6.1, 6.6, 6.0, 4.6, 6.4, 7.0, 6.0, 6.0], "secondSemester": [5.6, 6.0, 7.0, 6.1, 6.5, 5.6, 7.0, 6.8, 6.5, 6.7, 7.0], "reportCard": {"firstSemester": 6.1, "secondSemester": 6.4, "annual": 6.3}, "informativeGroups": {"firstSemester": [1, 1, 2, 2, 3, 3, 3, 3, 3], "secondSemester": [1, 1, 1, 2, 2, 3, 3, 3, 3, 3, 3]}},
      {"name": "Historia y Geografía", "teacher": "", "color": "#f8df9d", "weight": 1, "firstSemester": [6.3, 5.5, 7.0, 7.0, 7.0, 7.0, 5.9, 7.0, 7.0, 7.0, 6.8, 5.7, 7.0], "secondSemester": [6.4, 7.0, 7.0, 6.4, 6.6, 7.0, 7.0, 7.0, 6.8, 6.8, 7.0, 7.0], "reportCard": {"firstSemester": 6.6, "secondSemester": 6.8, "annual": 6.7}, "informativeGroups": {"firstSemester": [1, 1, 1, 1, 2, 2, 2, 2, 2, 3, 3, 3, 3], "secondSemester": [1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 3]}},
      {"name": "Idioma Extranjero (Inglés)", "teacher": "", "color": "#f7c5ba", "weight": 1, "firstSemester": [7.0, 6.6, 4.0, 6.1, 7.0, 6.5, 7.0, 7.0, 7.0, 7.0, 5.9, 7.0, 7.0, 7.0, 7.0], "secondSemester": [6.5, 7.0, 7.0, 5.8, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 6.3, 6.3, 7.0, 7.0, 6.6, 6.1], "reportCard": {"firstSemester": 6.6, "secondSemester": 6.7, "annual": 6.7}, "informativeGroups": {"firstSemester": [1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3], "secondSemester": [1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3]}},
      {"name": "Artes Plásticas", "teacher": "", "color": "#b7d7f5", "weight": 1, "firstSemester": [7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0], "secondSemester": [7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0], "reportCard": {"firstSemester": 7.0, "secondSemester": 7.0, "annual": 7.0}, "informativeGroups": {"firstSemester": [1, 1, 1, 1, 2, 2, 3, 3, 3, 3], "secondSemester": [1, 1, 1, 1, 1, 2, 3, 3, 3, 3]}},
      {"name": "Educación Musical", "teacher": "", "color": "#f8df9d", "weight": 1, "firstSemester": [7.0, 6.5, 7.0, 7.0, 7.0, 7.0], "secondSemester": [7.0, 7.0, 7.0, 7.0, 7.0, 7.0], "reportCard": {"firstSemester": 6.9, "secondSemester": 7.0, "annual": 7.0}, "informativeGroups": {"firstSemester": [1, 1, 2, 2, 3, 3], "secondSemester": [1, 1, 2, 2, 3, 3]}},
      {"name": "Educación Tecnológica", "teacher": "", "color": "#b9e4cf", "weight": 1, "firstSemester": [7.0, 7.0, 7.0, 7.0, 7.0, 6.8, 7.0, 6.8, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0], "secondSemester": [7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0], "reportCard": {"firstSemester": 7.0, "secondSemester": 7.0, "annual": 7.0}, "informativeGroups": {"firstSemester": [1, 1, 1, 1, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3], "secondSemester": [1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 3]}},
      {"name": "Educación Física", "teacher": "", "color": "#d9cdf7", "weight": 1, "firstSemester": [7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0], "secondSemester": [6.5, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0], "reportCard": {"firstSemester": 7.0, "secondSemester": 7.0, "annual": 7.0}, "informativeGroups": {"firstSemester": [1, 1, 2, 2, 2, 3, 3, 3, 3, 3], "secondSemester": [1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 3]}},
    ],
  },
  "6° Básico": {
    informativeWidths: {"firstSemester": [6, 5, 5], "secondSemester": [6, 5, 6]},
    informativeCounts: {"firstSemester": 3, "secondSemester": 3},
    recordedAverage: 6.9,
    subjects: [
      {"name": "Religión", "teacher": "", "color": "#b7d7f5", "weight": 1, "firstSemester": [7.0, 7.0, 7.0, 7.0, 7.0], "secondSemester": [7.0, 6.9, 6.8, 7.0, 7.0, 7.0, 7.0], "reportCard": {"firstSemester": 7.0, "secondSemester": 7.0, "annual": 7.0}, "informativeGroups": {"firstSemester": [1, 1, 2, 2, 3], "secondSemester": [1, 1, 2, 2, 2, 3, 3]}},
      {"name": "Lenguaje y Comunicación", "teacher": "", "color": "#f7c5ba", "weight": 1, "firstSemester": [6.1, 7.0, 7.0, 6.1, 7.0, 6.9, 7.0, 7.0], "secondSemester": [7.0, 6.6, 6.3, 6.9, 6.8, 6.5, 7.0, 6.0, 7.0, 6.8], "reportCard": {"firstSemester": 6.8, "secondSemester": 6.7, "annual": 6.8}, "informativeGroups": {"firstSemester": [1, 1, 2, 2, 2, 3, 3, 3], "secondSemester": [1, 1, 2, 2, 2, 3, 3, 3, 3, 3]}},
      {"name": "Matemáticas", "teacher": "", "color": "#b9e4cf", "weight": 1, "firstSemester": [7.0, 6.8, 7.0, 6.3, 6.9, 7.0, 7.0, 7.0, 7.0, 7.0], "secondSemester": [6.8, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0], "reportCard": {"firstSemester": 6.9, "secondSemester": 7.0, "annual": 7.0}, "informativeGroups": {"firstSemester": [1, 1, 1, 1, 2, 2, 2, 3, 3, 3], "secondSemester": [1, 1, 1, 2, 2, 3, 3, 3, 3, 3]}},
      {"name": "Ciencias Naturales", "teacher": "", "color": "#d9cdf7", "weight": 1, "firstSemester": [6.0, 6.1, 6.7, 6.3, 6.6, 7.0, 7.0], "secondSemester": [6.4, 6.7, 7.0, 7.0, 7.0, 6.4, 6.3, 6.3], "reportCard": {"firstSemester": 6.5, "secondSemester": 6.6, "annual": 6.6}, "informativeGroups": {"firstSemester": [1, 1, 2, 2, 3, 3, 3], "secondSemester": [1, 1, 1, 2, 2, 2, 3, 3]}},
      {"name": "Historia y Geografía", "teacher": "", "color": "#f8df9d", "weight": 1, "firstSemester": [6.7, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0], "secondSemester": [6.2, 7.0, 7.0, 7.0, 6.8, 7.0, 7.0], "reportCard": {"firstSemester": 7.0, "secondSemester": 6.9, "annual": 7.0}, "informativeGroups": {"firstSemester": [1, 2, 2, 2, 3, 3, 3, 3], "secondSemester": [2, 2, 2, 3, 3, 3, 3]}},
      {"name": "Idioma Extranjero (Inglés)", "teacher": "", "color": "#f7c5ba", "weight": 1, "firstSemester": [6.0, 6.9, 7.0, 7.0, 7.0, 7.0, 7.0, 6.7, 7.0, 7.0, 7.0, 6.4, 6.9, 7.0], "secondSemester": [7.0, 6.2, 6.3, 7.0, 7.0, 7.0, 7.0, 6.7, 7.0, 7.0, 7.0, 6.5, 7.0, 7.0], "reportCard": {"firstSemester": 6.9, "secondSemester": 6.8, "annual": 6.9}, "informativeGroups": {"firstSemester": [1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3], "secondSemester": [1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 3, 3, 3, 3]}},
      {"name": "Artes Plásticas", "teacher": "", "color": "#b7d7f5", "weight": 1, "firstSemester": [6.5, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0], "secondSemester": [7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0], "reportCard": {"firstSemester": 7.0, "secondSemester": 7.0, "annual": 7.0}, "informativeGroups": {"firstSemester": [1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 3, 3, 3, 3], "secondSemester": [1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3]}},
      {"name": "Educación Musical", "teacher": "", "color": "#f8df9d", "weight": 1, "firstSemester": [6.0, 7.0, 7.0, 6.2, 7.0, 7.0, 7.0, 7.0, 7.0], "secondSemester": [7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0], "reportCard": {"firstSemester": 6.8, "secondSemester": 7.0, "annual": 6.9}, "informativeGroups": {"firstSemester": [1, 1, 1, 2, 2, 2, 3, 3, 3], "secondSemester": [1, 1, 2, 2, 2, 3, 3]}},
      {"name": "Educación Tecnológica", "teacher": "", "color": "#b9e4cf", "weight": 1, "firstSemester": [7.0, 7.0, 6.5, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0], "secondSemester": [7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0], "reportCard": {"firstSemester": 7.0, "secondSemester": 7.0, "annual": 7.0}, "informativeGroups": {"firstSemester": [1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 3], "secondSemester": [1, 1, 1, 1, 1, 2, 2, 3, 3, 3, 3, 3]}},
      {"name": "Educación Física", "teacher": "", "color": "#d9cdf7", "weight": 1, "firstSemester": [7.0, 7.0, 6.6, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0], "secondSemester": [7.0, 7.0, 6.8, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0], "reportCard": {"firstSemester": 7.0, "secondSemester": 7.0, "annual": 7.0}, "informativeGroups": {"firstSemester": [1, 1, 2, 2, 2, 2, 3, 3, 3, 3], "secondSemester": [1, 1, 2, 2, 2, 2, 3, 3, 3, 3]}},
    ],
  },
  "7° Básico": {
    informativeWidths: {"firstSemester": [6, 5, 6]},
    informativeCounts: {"firstSemester": 3},
    recordedAverage: 6.9,
    subjects: [
      {"name": "Religión", "teacher": "", "color": "#b7d7f5", "weight": 1, "firstSemester": [7.0, 7.0, 7.0, 6.8, 7.0, 7.0], "secondSemester": [], "reportCard": {"firstSemester": 7.0, "annual": 7.0}, "informativeGroups": {"firstSemester": [1, 1, 2, 2, 3, 3]}},
      {"name": "Lenguaje y Comunicación", "teacher": "", "color": "#f7c5ba", "weight": 1, "firstSemester": [6.1, 6.2, 6.5, 6.4, 6.0, 7.0, 7.0, 7.0, 6.6, 6.6, 7.0, 7.0, 7.0], "secondSemester": [], "reportCard": {"firstSemester": 6.6, "annual": 6.6}, "informativeGroups": {"firstSemester": [1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3]}},
      {"name": "Matemáticas", "teacher": "", "color": "#b9e4cf", "weight": 1, "firstSemester": [6.8, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 6.5], "secondSemester": [], "reportCard": {"firstSemester": 6.9, "annual": 6.9}, "informativeGroups": {"firstSemester": [1, 1, 1, 2, 2, 2, 2, 2, 3, 3, 3]}},
      {"name": "Biología", "teacher": "", "color": "#d9cdf7", "weight": 1, "area": "Ciencias Naturales", "firstSemester": [7.0, 6.8, 7.0, 5.6, 5.6], "secondSemester": [], "reportCard": {"firstSemester": 6.4, "annual": 6.4}, "informativeGroups": {"firstSemester": [1, 2, 2, 3, 3]}},
      {"name": "Física", "teacher": "", "color": "#b7d7f5", "weight": 1, "area": "Ciencias Naturales", "firstSemester": [], "secondSemester": [], "informativeGroups": {"firstSemester": []}},
      {"name": "Química", "teacher": "", "color": "#f8df9d", "weight": 1, "area": "Ciencias Naturales", "firstSemester": [7.0, 6.3, 6.6, 7.0, 7.0], "secondSemester": [], "reportCard": {"firstSemester": 6.8, "annual": 6.8}, "informativeGroups": {"firstSemester": [1, 1, 2, 2, 3]}},
      {"name": "Historia y Geografía", "teacher": "", "color": "#f7c5ba", "weight": 1, "firstSemester": [6.8, 7.0, 7.0, 6.7, 7.0], "secondSemester": [], "reportCard": {"firstSemester": 6.9, "annual": 6.9}, "informativeGroups": {"firstSemester": [1, 2, 2, 3, 3]}},
      {"name": "Idioma Extranjero (Inglés)", "teacher": "", "color": "#f8df9d", "weight": 1, "firstSemester": [7.0, 6.5, 7.0, 6.8, 7.0, 7.0, 7.0, 7.0, 7.0, 6.7, 7.0, 7.0], "secondSemester": [], "reportCard": {"firstSemester": 6.9, "annual": 6.9}, "informativeGroups": {"firstSemester": [1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3]}},
      {"name": "Artes Plásticas", "teacher": "", "color": "#b7d7f5", "weight": 1, "firstSemester": [6.9, 7.0, 7.0, 7.0, 7.0, 7.0, 6.8, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0], "secondSemester": [], "reportCard": {"firstSemester": 7.0, "annual": 7.0}, "informativeGroups": {"firstSemester": [1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3]}},
      {"name": "Educación Musical", "teacher": "", "color": "#b9e4cf", "weight": 1, "firstSemester": [6.5, 6.5, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0], "secondSemester": [], "reportCard": {"firstSemester": 6.9, "annual": 6.9}, "informativeGroups": {"firstSemester": [1, 1, 1, 2, 2, 2, 3, 3, 3]}},
      {"name": "Educación Tecnológica", "teacher": "", "color": "#d9cdf7", "weight": 1, "firstSemester": [6.3, 6.5, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 6.9, 7.0], "secondSemester": [], "reportCard": {"firstSemester": 6.9, "annual": 6.9}, "informativeGroups": {"firstSemester": [1, 1, 2, 2, 2, 3, 3, 3, 3, 3, 3]}},
      {"name": "Educación Física", "teacher": "", "color": "#f7c5ba", "weight": 1, "firstSemester": [7.0, 7.0, 6.0, 7.0, 7.0, 7.0, 7.0, 7.0, 6.0, 7.0, 7.0], "secondSemester": [], "reportCard": {"firstSemester": 6.8, "annual": 6.8}, "informativeGroups": {"firstSemester": [1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 3]}},
    ],
  },
  "I° Medio": {
    informativeWidths: {"firstSemester": [3, 4, 4], "secondSemester": [4, 3, 3]},
    informativeCounts: {"firstSemester": 3, "secondSemester": 3},
    recordedAverage: 6.9,
    subjects: [
      {"name": "Religión", "teacher": "", "color": "#b7d7f5", "weight": 1, "firstSemester": [7.0, 7.0, 7.0, 7.0, 7.0, 7.0], "secondSemester": [7.0, 7.0, 6.8, 6.8, 7.0, 7.0], "reportCard": {"firstSemester": 7.0, "secondSemester": 6.9, "annual": 7.0}, "informativeGroups": {"firstSemester": [1, 1, 2, 2, 3, 3], "secondSemester": [1, 1, 2, 2, 3, 3]}},
      {"name": "Lenguaje", "teacher": "", "color": "#f7c5ba", "weight": 1, "firstSemester": [6.7, 5.1, 7.0, 7.0, 6.7, 7.0, 6.7], "secondSemester": [7.0, 7.0, 7.0, 6.5, 7.0, 7.0, 6.8, 7.0, 7.0, 7.0], "reportCard": {"firstSemester": 6.6, "secondSemester": 6.9, "annual": 6.8}, "informativeGroups": {"firstSemester": [1, 2, 2, 2, 2, 3, 3], "secondSemester": [1, 1, 1, 1, 2, 2, 2, 3, 3, 3]}},
      {"name": "Inglés", "teacher": "", "color": "#f8df9d", "weight": 1, "firstSemester": [7.0, 6.8, 7.0, 7.0, 7.0, 6.7], "secondSemester": [7.0, 7.0, 7.0, 7.0, 7.0, 7.0], "reportCard": {"firstSemester": 6.9, "secondSemester": 7.0, "annual": 7.0}, "informativeGroups": {"firstSemester": [1, 1, 2, 2, 3, 3], "secondSemester": [1, 1, 2, 2, 3, 3]}},
      {"name": "Matemática", "teacher": "", "color": "#b9e4cf", "weight": 1, "firstSemester": [7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0], "secondSemester": [7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0], "reportCard": {"firstSemester": 7.0, "secondSemester": 7.0, "annual": 7.0}, "informativeGroups": {"firstSemester": [1, 2, 2, 2, 3, 3, 3, 3], "secondSemester": [1, 1, 1, 2, 2, 3, 3]}},
      {"name": "Biología", "teacher": "", "color": "#d9cdf7", "weight": 1, "firstSemester": [6.1, 5.2, 6.6, 6.2, 7.0, 7.0], "secondSemester": [7.0, 7.0, 7.0, 6.6, 7.0, 7.0], "reportCard": {"firstSemester": 6.4, "secondSemester": 6.9, "annual": 6.7}, "informativeGroups": {"firstSemester": [1, 2, 2, 2, 3, 3], "secondSemester": [1, 1, 2, 2, 3, 3]}},
      {"name": "Historia del Arte", "teacher": "", "color": "#b7d7f5", "weight": 1, "firstSemester": [6.7, 7.0, 7.0, 7.0, 6.9], "secondSemester": [6.5, 6.7, 6.3, 6.1, 6.9, 6.9, 6.8], "reportCard": {"firstSemester": 6.9, "secondSemester": 6.6, "annual": 6.8}, "informativeGroups": {"firstSemester": [1, 2, 2, 3, 3], "secondSemester": [1, 2, 2, 2, 3, 3, 3]}},
      {"name": "Historia", "teacher": "", "color": "#f7c5ba", "weight": 1, "firstSemester": [6.6, 7.0, 7.0, 7.0], "secondSemester": [6.5, 6.5, 6.3, 6.2, 7.0, 6.1, 7.0], "reportCard": {"firstSemester": 6.9, "secondSemester": 6.5, "annual": 6.7}, "informativeGroups": {"firstSemester": [2, 2, 3, 3], "secondSemester": [1, 1, 1, 2, 3, 3, 3]}},
      {"name": "Ed. Física", "teacher": "", "color": "#f8df9d", "weight": 1, "firstSemester": [7.0, 7.0, 7.0, 7.0], "secondSemester": [7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0], "reportCard": {"firstSemester": 7.0, "secondSemester": 7.0, "annual": 7.0}, "informativeGroups": {"firstSemester": [1, 1, 2, 3], "secondSemester": [1, 1, 1, 2, 2, 2, 3, 3]}},
      {"name": "Música", "teacher": "", "color": "#b9e4cf", "weight": 1, "firstSemester": [7.0, 7.0, 7.0, 7.0, 7.0, 7.0], "secondSemester": [7.0, 7.0, 7.0, 7.0, 7.0, 7.0], "reportCard": {"firstSemester": 7.0, "secondSemester": 7.0, "annual": 7.0}, "informativeGroups": {"firstSemester": [1, 1, 2, 2, 3, 3], "secondSemester": [1, 1, 2, 2, 3, 3]}},
      {"name": "Física", "teacher": "", "color": "#d9cdf7", "weight": 1, "firstSemester": [7.0, 7.0, 7.0, 7.0, 7.0, 6.6, 6.6], "secondSemester": [6.5, 7.0, 6.9, 7.0, 6.5], "reportCard": {"firstSemester": 6.9, "secondSemester": 6.8, "annual": 6.9}, "informativeGroups": {"firstSemester": [1, 2, 2, 3, 3, 3, 3], "secondSemester": [1, 2, 3, 3, 3]}},
      {"name": "Química", "teacher": "", "color": "#b7d7f5", "weight": 1, "firstSemester": [7.0, 5.8, 7.0, 7.0, 7.0, 7.0], "secondSemester": [6.7, 7.0, 6.5, 6.5, 7.0, 7.0], "reportCard": {"firstSemester": 6.8, "secondSemester": 6.8, "annual": 6.8}, "informativeGroups": {"firstSemester": [1, 1, 3, 3, 3, 3], "secondSemester": [1, 1, 2, 2, 3, 3]}},
    ],
    removedGrades: [
      {"subject": "Historia", "semester": "firstSemester", "grade": 5.4},
      {"subject": "Lenguaje", "semester": "firstSemester", "grade": 4.9},
    ],
  },
  "II° Medio": {
    informativeWidths: {"firstSemester": [4, 4, 4], "secondSemester": [5, 4, 5]},
    informativeCounts: {"firstSemester": 3, "secondSemester": 3},
    recordedAverage: 7.0,
    subjects: [
      {"name": "Religión", "teacher": "", "color": "#b7d7f5", "weight": 1, "firstSemester": [6.9, 7.0, 7.0, 7.0], "secondSemester": [7.0, 6.7, 7.0, 7.0, 7.0, 7.0], "reportCard": {"firstSemester": 7.0, "secondSemester": 7.0, "annual": 7.0}, "informativeGroups": {"firstSemester": [1, 2, 2, 3], "secondSemester": [1, 1, 2, 2, 3, 3]}},
      {"name": "Lenguaje", "teacher": "", "color": "#f7c5ba", "weight": 1, "firstSemester": [6.4, 7.0, 7.0, 6.6, 7.0, 7.0, 7.0, 7.0], "secondSemester": [7.0, 7.0, 7.0, 6.6, 6.9, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0], "reportCard": {"firstSemester": 6.9, "secondSemester": 7.0, "annual": 7.0}, "informativeGroups": {"firstSemester": [1, 1, 2, 2, 2, 2, 3, 3], "secondSemester": [1, 1, 1, 1, 2, 2, 2, 3, 3, 3, 3]}},
      {"name": "Inglés", "teacher": "", "color": "#f8df9d", "weight": 1, "firstSemester": [7.0, 6.8, 7.0, 7.0, 7.0, 6.7, 6.2, 6.5, 7.0], "secondSemester": [7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0], "reportCard": {"firstSemester": 6.8, "secondSemester": 7.0, "annual": 6.9}, "informativeGroups": {"firstSemester": [1, 1, 2, 2, 2, 3, 3, 3, 3], "secondSemester": [1, 1, 1, 1, 1, 2, 2, 3, 3, 3, 3, 3]}},
      {"name": "Matemática", "teacher": "", "color": "#b9e4cf", "weight": 1, "firstSemester": [7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0], "secondSemester": [7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0], "reportCard": {"firstSemester": 7.0, "secondSemester": 7.0, "annual": 7.0}, "informativeGroups": {"firstSemester": [1, 1, 2, 2, 2, 3, 3, 3, 3], "secondSemester": [1, 1, 1, 2, 3, 3, 3]}},
      {"name": "Biología", "teacher": "", "color": "#d9cdf7", "weight": 1, "firstSemester": [7.0, 6.7, 6.7, 7.0, 7.0, 7.0], "secondSemester": [7.0, 7.0, 7.0, 6.8, 7.0, 7.0, 7.0], "reportCard": {"firstSemester": 6.9, "secondSemester": 7.0, "annual": 7.0}, "informativeGroups": {"firstSemester": [1, 2, 2, 3, 3, 3], "secondSemester": [1, 1, 2, 2, 3, 3, 3]}},
      {"name": "Historia del Arte", "teacher": "", "color": "#b7d7f5", "weight": 1, "firstSemester": [7.0, 7.0, 6.9, 7.0, 7.0, 7.0], "secondSemester": [6.6, 6.9, 7.0, 7.0, 7.0, 7.0], "reportCard": {"firstSemester": 7.0, "secondSemester": 6.9, "annual": 7.0}, "informativeGroups": {"firstSemester": [1, 1, 2, 2, 3, 3], "secondSemester": [1, 1, 2, 3, 3, 3]}},
      {"name": "Historia", "teacher": "", "color": "#f7c5ba", "weight": 1, "firstSemester": [6.7, 7.0, 6.8, 6.8, 6.8, 6.8], "secondSemester": [7.0, 6.8, 7.0, 7.0, 7.0, 7.0, 7.0], "reportCard": {"firstSemester": 6.8, "secondSemester": 7.0, "annual": 6.9}, "informativeGroups": {"firstSemester": [1, 1, 2, 2, 3, 3], "secondSemester": [1, 1, 2, 2, 2, 3, 3]}},
      {"name": "Ed. Física", "teacher": "", "color": "#f8df9d", "weight": 1, "firstSemester": [7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0], "secondSemester": [7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0], "reportCard": {"firstSemester": 7.0, "secondSemester": 7.0, "annual": 7.0}, "informativeGroups": {"firstSemester": [1, 1, 1, 2, 2, 2, 3, 3, 3], "secondSemester": [1, 1, 1, 2, 2, 2, 3, 3, 3]}},
      {"name": "Música", "teacher": "", "color": "#b9e4cf", "weight": 1, "firstSemester": [7.0, 7.0, 7.0, 7.0, 7.0, 7.0], "secondSemester": [7.0, 7.0, 7.0, 7.0, 7.0, 7.0], "reportCard": {"firstSemester": 7.0, "secondSemester": 7.0, "annual": 7.0}, "informativeGroups": {"firstSemester": [1, 1, 2, 2, 3, 3], "secondSemester": [1, 1, 2, 2, 3, 3]}},
      {"name": "Física", "teacher": "", "color": "#d9cdf7", "weight": 1, "firstSemester": [7.0, 7.0, 7.0, 7.0, 7.0, 6.8], "secondSemester": [7.0, 7.0, 7.0, 7.0, 7.0, 7.0], "reportCard": {"firstSemester": 7.0, "secondSemester": 7.0, "annual": 7.0}, "informativeGroups": {"firstSemester": [1, 1, 2, 2, 3, 3], "secondSemester": [1, 1, 2, 2, 3, 3]}},
      {"name": "Química", "teacher": "", "color": "#b7d7f5", "weight": 1, "firstSemester": [7.0, 6.8, 7.0, 6.8, 6.8], "secondSemester": [7.0, 7.0, 7.0, 7.0, 7.0], "reportCard": {"firstSemester": 6.9, "secondSemester": 7.0, "annual": 7.0}, "informativeGroups": {"firstSemester": [1, 1, 2, 3, 3], "secondSemester": [1, 1, 2, 3, 3]}},
      {"name": "Filosofía", "teacher": "", "color": "#f7c5ba", "weight": 1, "firstSemester": [7.0, 7.0, 7.0, 7.0], "secondSemester": [7.0, 7.0, 7.0, 7.0, 7.0], "reportCard": {"firstSemester": 7.0, "secondSemester": 7.0, "annual": 7.0}, "informativeGroups": {"firstSemester": [1, 2, 3, 3], "secondSemester": [1, 2, 3, 3, 3]}},
    ],
    removedGrades: [
      {"subject": "Inglés", "semester": "firstSemester", "grade": 5},
      {"subject": "Lenguaje", "semester": "firstSemester", "grade": 6.1},
      {"subject": "Lenguaje", "semester": "secondSemester", "grade": 6.4},
      {"subject": "Historia del Arte", "semester": "secondSemester", "grade": 6.5},
      {"subject": "Matemática", "semester": "secondSemester", "grade": 6.9},
    ],
  },
  "III° Medio": {
    informativeWidths: {"firstSemester": [5, 4, 4], "secondSemester": [4, 4, 4]},
    informativeCounts: {"firstSemester": 3, "secondSemester": 3},
    recordedAverage: 7.0,
    subjects: [
      {"name": "Religión", "teacher": "", "color": "#b7d7f5", "weight": 1, "firstSemester": [7.0, 6.9, 7.0], "secondSemester": [7.0, 7.0], "reportCard": {"firstSemester": 7.0, "secondSemester": 7.0, "annual": 7.0}, "informativeGroups": {"firstSemester": [1, 2, 3], "secondSemester": [1, 2]}},
      {"name": "Lenguaje", "teacher": "", "color": "#f7c5ba", "weight": 1, "firstSemester": [7.0, 7.0, 7.0, 7.0, 7.0, 7.0], "secondSemester": [7.0, 7.0, 7.0, 7.0, 7.0], "reportCard": {"firstSemester": 7.0, "secondSemester": 7.0, "annual": 7.0}, "informativeGroups": {"firstSemester": [1, 1, 2, 2, 3, 3], "secondSemester": [1, 2, 2, 3, 3]}},
      {"name": "Matemática", "teacher": "", "color": "#f8df9d", "weight": 1, "firstSemester": [7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0], "secondSemester": [7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0], "reportCard": {"firstSemester": 7.0, "secondSemester": 7.0, "annual": 7.0}, "informativeGroups": {"firstSemester": [1, 1, 2, 2, 2, 3, 3, 3], "secondSemester": [1, 1, 2, 2, 2, 3, 3]}},
      {"name": "Biología", "teacher": "", "color": "#b9e4cf", "weight": 1, "firstSemester": [7.0, 6.8, 7.0, 7.0, 6.7, 6.7], "secondSemester": [7.0, 6.7, 7.0, 7.0, 7.0], "reportCard": {"firstSemester": 6.9, "secondSemester": 6.9, "annual": 6.9}, "informativeGroups": {"firstSemester": [1, 2, 2, 3, 3, 3], "secondSemester": [1, 2, 3, 3, 3]}},
      {"name": "Física", "teacher": "", "color": "#d9cdf7", "weight": 1, "firstSemester": [7.0, 7.0, 7.0, 7.0, 7.0, 7.0], "secondSemester": [7.0, 7.0, 7.0, 7.0, 7.0, 7.0], "reportCard": {"firstSemester": 7.0, "secondSemester": 6.9, "annual": 7.0}, "informativeGroups": {"firstSemester": [1, 2, 2, 3, 3, 3], "secondSemester": [1, 1, 2, 2, 3, 3]}},
      {"name": "Educación Cívica", "teacher": "", "color": "#b7d7f5", "weight": 1, "firstSemester": [7.0, 7.0, 7.0], "secondSemester": [7.0, 7.0, 7.0, 7.0], "reportCard": {"firstSemester": 7.0, "secondSemester": 7.0, "annual": 7.0}, "informativeGroups": {"firstSemester": [1, 1, 3], "secondSemester": [1, 2, 2, 3]}},
      {"name": "Historia", "teacher": "", "color": "#f7c5ba", "weight": 1, "firstSemester": [7.0, 7.0, 7.0, 7.0, 7.0, 7.0], "secondSemester": [7.0, 7.0, 7.0, 7.0, 7.0, 7.0], "reportCard": {"firstSemester": 7.0, "secondSemester": 7.0, "annual": 7.0}, "informativeGroups": {"firstSemester": [1, 2, 2, 3, 3, 3], "secondSemester": [1, 1, 2, 3, 3, 3]}},
      {"name": "Inglés", "teacher": "", "color": "#f8df9d", "weight": 1, "firstSemester": [7.0, 6.7, 7.0, 7.0, 7.0, 6.4], "secondSemester": [6.8, 7.0, 7.0, 7.0, 7.0], "reportCard": {"firstSemester": 6.9, "secondSemester": 7.0, "annual": 7.0}, "informativeGroups": {"firstSemester": [1, 1, 2, 2, 3, 3], "secondSemester": [1, 2, 2, 3, 3]}},
      {"name": "Filosofía", "teacher": "", "color": "#b9e4cf", "weight": 1, "firstSemester": [6.8], "secondSemester": [7.0, 7.0, 7.0], "reportCard": {"firstSemester": 6.8, "secondSemester": 7.0, "annual": 6.9}, "informativeGroups": {"firstSemester": [2], "secondSemester": [1, 2, 3]}},
      {"name": "Electivo I", "teacher": "", "color": "#d9cdf7", "weight": 1, "firstSemester": [7.0, 7.0, 7.0, 7.0, 7.0, 7.0], "secondSemester": [7.0, 7.0, 7.0], "reportCard": {"firstSemester": 7.0, "secondSemester": 7.0, "annual": 7.0}, "informativeGroups": {"firstSemester": [1, 1, 2, 2, 3, 3], "secondSemester": [2, 2, 3]}},
      {"name": "Electivo II", "teacher": "", "color": "#b7d7f5", "weight": 1, "firstSemester": [7.0, 7.0, 7.0, 6.8], "secondSemester": [7.0, 7.0, 7.0, 7.0, 7.0], "reportCard": {"firstSemester": 7.0, "secondSemester": 7.0, "annual": 7.0}, "informativeGroups": {"firstSemester": [1, 2, 2, 3], "secondSemester": [1, 1, 2, 2, 3]}},
      {"name": "Electivo III", "teacher": "", "color": "#f7c5ba", "weight": 1, "firstSemester": [7.0, 7.0, 7.0, 7.0, 7.0, 7.0], "secondSemester": [7.0, 7.0, 7.0, 7.0, 7.0, 7.0], "reportCard": {"firstSemester": 7.0, "secondSemester": 7.0, "annual": 7.0}, "informativeGroups": {"firstSemester": [1, 1, 2, 2, 3, 3], "secondSemester": [1, 1, 1, 2, 2, 3]}},
      {"name": "Ed. Física", "teacher": "", "color": "#f8df9d", "weight": 1, "firstSemester": [7.0, 6.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0], "secondSemester": [7.0, 7.0, 7.0, 7.0], "reportCard": {"firstSemester": 6.9, "secondSemester": 7.0, "annual": 7.0}, "informativeGroups": {"firstSemester": [1, 1, 1, 1, 2, 2, 3, 3, 3, 3], "secondSemester": [1, 1, 1, 3]}},
    ],
    removedGrades: [
      {"subject": "Electivo II", "semester": "firstSemester", "grade": 5.6},
      {"subject": "Educación Cívica", "semester": "firstSemester", "grade": 6.3},
      {"subject": "Filosofía", "semester": "firstSemester", "grade": 6.4},
      {"subject": "Religión", "semester": "secondSemester", "grade": 6.8},
      {"subject": "Inglés", "semester": "secondSemester", "grade": 6.8},
      {"subject": "Biología", "semester": "secondSemester", "grade": 6.7},
    ],
  },
  "IV° Medio": {
    informativeWidths: {"firstSemester": [4, 4], "secondSemester": [3, 5]},
    informativeCounts: {"firstSemester": 2, "secondSemester": 2},
    recordedAverage: 7.0,
    subjects: [
      {"name": "Religión", "teacher": "", "color": "#b7d7f5", "weight": 1, "firstSemester": [7.0, 7.0], "secondSemester": [7.0], "reportCard": {"firstSemester": 7.0, "secondSemester": 7.0, "annual": 7.0}, "informativeGroups": {"firstSemester": [1, 2], "secondSemester": [2]}},
      {"name": "Lenguaje", "teacher": "", "color": "#f7c5ba", "weight": 1, "firstSemester": [7.0, 7.0], "secondSemester": [7.0, 7.0, 7.0, 7.0, 7.0], "reportCard": {"firstSemester": 7.0, "secondSemester": 7.0, "annual": 7.0}, "informativeGroups": {"firstSemester": [1, 2], "secondSemester": [1, 1, 2, 2, 2]}},
      {"name": "Matemática", "teacher": "", "color": "#f8df9d", "weight": 1, "firstSemester": [7.0, 7.0, 7.0, 7.0, 7.0], "secondSemester": [7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0], "reportCard": {"firstSemester": 7.0, "secondSemester": 7.0, "annual": 7.0}, "informativeGroups": {"firstSemester": [1, 1, 1, 1, 2], "secondSemester": [1, 1, 1, 2, 2, 2, 2]}},
      {"name": "Inglés", "teacher": "", "color": "#b9e4cf", "weight": 1, "firstSemester": [7.0, 7.0], "secondSemester": [7.0], "reportCard": {"firstSemester": 7.0, "secondSemester": 7.0, "annual": 7.0}, "informativeGroups": {"firstSemester": [1, 2], "secondSemester": [1]}},
      {"name": "Biología", "teacher": "", "color": "#d9cdf7", "weight": 1, "firstSemester": [7.0, 7.0], "secondSemester": [7.0, 7.0], "reportCard": {"firstSemester": 7.0, "secondSemester": 7.0, "annual": 7.0}, "informativeGroups": {"firstSemester": [1, 2], "secondSemester": [1, 2]}},
      {"name": "Electivo I", "teacher": "", "color": "#b7d7f5", "weight": 1, "firstSemester": [], "secondSemester": [], "reportCard": {"firstSemester": 7.0, "secondSemester": 7.0, "annual": 7.0}, "area": "Electivo I", "informativeGroups": {"firstSemester": [], "secondSemester": []}},
      {"name": "Física", "teacher": "", "color": "#f7c5ba", "weight": 1, "firstSemester": [7.0, 7.0, 7.0], "secondSemester": [7.0, 7.0], "reportCard": {"firstSemester": 7.0, "secondSemester": 7.0, "annual": 7.0}, "area": "Electivo I", "informativeGroups": {"firstSemester": [1, 2, 2], "secondSemester": [1, 2]}},
      {"name": "Química", "teacher": "", "color": "#f8df9d", "weight": 1, "firstSemester": [7.0, 7.0, 7.0], "secondSemester": [7.0, 7.0], "reportCard": {"firstSemester": 7.0, "secondSemester": 7.0, "annual": 7.0}, "area": "Electivo I", "informativeGroups": {"firstSemester": [1, 1, 2], "secondSemester": [1, 2]}},
      {"name": "Física Específico", "teacher": "", "color": "#b9e4cf", "weight": 1, "firstSemester": [7.0, 7.0], "secondSemester": [7.0, 7.0], "reportCard": {"firstSemester": 7.0, "secondSemester": 7.0, "annual": 7.0}, "area": "Electivo I", "informativeGroups": {"firstSemester": [1, 2], "secondSemester": [1, 2]}},
      {"name": "Electivo II", "teacher": "", "color": "#d9cdf7", "weight": 1, "firstSemester": [], "secondSemester": [], "reportCard": {"firstSemester": 7.0, "secondSemester": 7.0, "annual": 7.0}, "area": "Electivo II", "informativeGroups": {"firstSemester": [], "secondSemester": []}},
      {"name": "Matemática Avanzada", "teacher": "", "color": "#b7d7f5", "weight": 1, "firstSemester": [7.0, 7.0], "secondSemester": [7.0], "reportCard": {"firstSemester": 7.0, "secondSemester": 7.0, "annual": 7.0}, "area": "Electivo II", "informativeGroups": {"firstSemester": [1, 2], "secondSemester": [1]}},
      {"name": "Programación", "teacher": "", "color": "#f7c5ba", "weight": 1, "firstSemester": [7.0, 7.0], "secondSemester": [7.0, 7.0, 7.0], "reportCard": {"firstSemester": 7.0, "secondSemester": 7.0, "annual": 7.0}, "area": "Electivo II", "informativeGroups": {"firstSemester": [1, 2], "secondSemester": [1, 2, 2]}},
      {"name": "Electivo III", "teacher": "", "color": "#f8df9d", "weight": 1, "firstSemester": [7.0, 7.0, 7.0, 7.0], "secondSemester": [7.0, 7.0, 7.0, 7.0], "reportCard": {"firstSemester": 7.0, "secondSemester": 7.0, "annual": 7.0}, "informativeGroups": {"firstSemester": [1, 1, 2, 2], "secondSemester": [1, 1, 2, 2]}},
      {"name": "Ed. Física", "teacher": "", "color": "#b9e4cf", "weight": 1, "firstSemester": [7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0], "secondSemester": [7.0, 7.0, 7.0], "reportCard": {"firstSemester": 7.0, "secondSemester": 7.0, "annual": 7.0}, "informativeGroups": {"firstSemester": [1, 1, 1, 1, 2, 2, 2], "secondSemester": [2, 2, 2]}},
    ],
    removedGrades: [
      {"subject": "Biología", "semester": "firstSemester", "grade": 6.8},
      {"subject": "Ed. Física", "semester": "firstSemester", "grade": 6.6},
      {"subject": "Religión", "semester": "secondSemester", "grade": 6.6},
    ],
  },
};

// Última columna de IV° que las primeras importaciones incluyeron como evaluación.
export const legacySchoolSemesterTotals: Record<string, Partial<Record<Semester, number>>> = {
  "Religión": {"firstSemester": 7.0, "secondSemester": 7.0},
  "Lenguaje": {"firstSemester": 7.0, "secondSemester": 7.0},
  "Matemática": {"firstSemester": 7.0, "secondSemester": 7.0},
  "Inglés": {"firstSemester": 7.0, "secondSemester": 7.0},
  "Biología": {"firstSemester": 7.0, "secondSemester": 7.0},
  "Electivo I": {"firstSemester": 7.0, "secondSemester": 7.0},
  "Electivo II": {"firstSemester": 7.0, "secondSemester": 7.0},
  "Electivo III": {"firstSemester": 7.0, "secondSemester": 7.0},
  "Ed. Física": {"firstSemester": 7.0, "secondSemester": 7.0},
};

export const importedSchoolRanking = 1000.0;

// Promedio Universidad.xlsx · 1 Sem a 6 Sem
export const universityCourses: TrackedCourse[] = [
  {
    id: "excel-mat1610", name: "Cálculo I", code: "MAT1610", credits: 10, room: "", color: "#b7d7f5", semester: "2025-1", roundToTenth: true, importedNote: 6.2, curriculumId: "mat1610",
    assessments: [
      {"name": "I1", "weight": 20.0, "grade": 6.5},
      {"name": "I2", "weight": 20.0, "grade": 6.9},
      {"name": "I3", "weight": 20.0, "grade": 5.9},
      {"name": "Laboratorio 1", "weight": 2.5, "grade": 7.0},
      {"name": "Laboratorio 2", "weight": 2.5, "grade": 7.0},
      {"name": "Laboratorio 3", "weight": 2.5, "grade": 7.0},
      {"name": "Laboratorio 4", "weight": 2.5, "grade": 7.0},
      {"name": "Examen", "weight": 30.0, "grade": 5.3},
    ],
  },
  {
    id: "excel-mat1203", name: "Álgebra Lineal", code: "MAT1203", credits: 10, room: "", color: "#b7d7f5", semester: "2025-1", roundToTenth: true, importedNote: 6.4, curriculumId: "mat1203",
    assessments: [
      {"name": "Prueba 1", "weight": 20.0, "grade": 6.1},
      {"name": "Prueba 2", "weight": 20.0, "grade": 6.5},
      {"name": "Prueba 3", "weight": 20.0, "grade": 6.8},
      {"name": "Lab", "weight": 3.333333333333, "grade": 6.7},
      {"name": "Lab", "weight": 3.333333333333, "grade": 7.0},
      {"name": "Lab", "weight": 3.333333333333, "grade": 7.0},
      {"name": "Examen", "weight": 30.0, "grade": 6.0},
    ],
  },
  {
    id: "excel-ing1004", name: "Desafíos de la Ingeniería", code: "ING1004", credits: 10, room: "", color: "#b7d7f5", semester: "2025-1", roundToTenth: true, importedNote: 5.9, curriculumId: "ing1004",
    assessments: [
      {"name": "Tarea", "weight": 7.5, "grade": 6.1},
      {"name": "Tarea", "weight": 7.5, "grade": 6.3},
      {"name": "Tarea", "weight": 7.5, "grade": 6.7},
      {"name": "Tarea", "weight": 7.5, "grade": 5.5},
      {"name": "P1", "weight": 10.0, "grade": 4.9},
      {"name": "P2", "weight": 10.0, "grade": 4.1},
      {"name": "P3", "weight": 10.0, "grade": 6.3},
      {"name": "Pre-feria", "weight": 7.5, "grade": 5.5},
      {"name": "Feria", "weight": 12.5, "grade": 7.0},
      {"name": "Taller", "weight": 7.5, "grade": 7.0},
      {"name": "En clases", "weight": 12.5, "grade": 6.0},
    ],
  },
  {
    id: "excel-qim100e", name: "Química para Ingeniería", code: "QIM100E", credits: 10, room: "", color: "#b7d7f5", semester: "2025-1", roundToTenth: true, importedNote: 6.1, curriculumId: "qim100e",
    assessments: [
      {"name": "Control taller", "weight": 1.225, "grade": 7.0},
      {"name": "Control taller", "weight": 1.225, "grade": 7.0},
      {"name": "Control taller", "weight": 1.225, "grade": 7.0},
      {"name": "Control taller", "weight": 1.225, "grade": 5.3},
      {"name": "Prueba 1", "weight": 22.05, "grade": 5.8},
      {"name": "Control lab", "weight": 3.0, "grade": 7.0},
      {"name": "Control lab", "weight": 3.0, "grade": 7.0},
      {"name": "Control lab", "weight": 3.0, "grade": 7.0},
      {"name": "Control lab", "weight": 3.0, "grade": 6.8},
      {"name": "Informe", "weight": 3.6, "grade": 5.4},
      {"name": "Informe", "weight": 3.6, "grade": 5.5},
      {"name": "Informe", "weight": 3.6, "grade": 6.5},
      {"name": "Informe", "weight": 3.6, "grade": 6.3},
      {"name": "Informe", "weight": 3.6, "grade": 6.7},
      {"name": "Prueba 2", "weight": 22.05, "grade": 6.0},
      {"name": "Examen", "weight": 21.0, "grade": 5.9},
    ],
  },
  {
    id: "excel-fil2001", name: "Filosofía: ¿Para Qué?", code: "FIL2001", credits: 10, room: "", color: "#b7d7f5", semester: "2025-1", roundToTenth: true, importedNote: 6.6, curriculumId: "fil2001",
    assessments: [
      {"name": "Prueba 1", "weight": 30.0, "grade": 6.3},
      {"name": "Parejas", "weight": 20.0, "grade": 6.8},
      {"name": "Prueba 2", "weight": 30.0, "grade": 6.6},
      {"name": "Podcast", "weight": 20.0, "grade": 6.7},
    ],
  },
  {
    id: "excel-mat1620", name: "Cálculo II", code: "MAT1620", credits: 10, room: "", color: "#b7d7f5", semester: "2025-2", roundToTenth: true, importedNote: 5.3, curriculumId: "mat1620",
    assessments: [
      {"name": "I1", "weight": 20.0, "grade": 6.1},
      {"name": "I2", "weight": 20.0, "grade": 4.9},
      {"name": "I3", "weight": 20.0, "grade": 5.1},
      {"name": "Lab 1", "weight": 3.333333333333, "grade": 6.7},
      {"name": "Lab 2", "weight": 3.333333333333, "grade": 5.5},
      {"name": "Lab 3", "weight": 3.333333333333, "grade": 7.0},
      {"name": "Examen", "weight": 30.0, "grade": 4.7},
    ],
  },
  {
    id: "excel-ice1514", name: "Dinámica", code: "ICE1514", credits: 10, room: "", color: "#b7d7f5", semester: "2025-2", roundToTenth: true, importedNote: 6.0, curriculumId: "ice1514",
    assessments: [
      {"name": "I1", "weight": 14.0, "grade": 5.9},
      {"name": "I2", "weight": 14.0, "grade": 4.8},
      {"name": "Control 1", "weight": 7.0, "grade": 5.5},
      {"name": "Control 2", "weight": 7.0, "grade": 7.0},
      {"name": "Control 3", "weight": 7.0, "grade": 5.5},
      {"name": "Talleres", "weight": 7.0, "grade": 7.0},
      {"name": "Examen", "weight": 14.0, "grade": 5.3},
      {"name": "Laboratorio", "weight": 30.0, "grade": 6.8},
    ],
  },
  {
    id: "excel-ics1513", name: "Introducción a la Economía", code: "ICS1513", credits: 10, room: "", color: "#b7d7f5", semester: "2025-2", roundToTenth: true, importedNote: 6.0, curriculumId: "ics1513",
    assessments: [
      {"name": "I1", "weight": 20.0, "grade": 5.8},
      {"name": "I2", "weight": 20.0, "grade": 5.4},
      {"name": "Nota Proyecto", "weight": 15.0, "grade": 6.8},
      {"name": "Control 1", "weight": 1.5, "grade": 7.0},
      {"name": "Control 2", "weight": 1.5, "grade": 7.0},
      {"name": "Control 3", "weight": 1.5, "grade": 7.0},
      {"name": "Control 4", "weight": 1.5, "grade": 5.8},
      {"name": "Control 5", "weight": 1.5, "grade": 7.0},
      {"name": "Control 6", "weight": 1.5, "grade": 7.0},
      {"name": "Control 7", "weight": 1.5, "grade": 5.8},
      {"name": "Control 8", "weight": 1.5, "grade": 7.0},
      {"name": "Control 9", "weight": 1.5, "grade": 7.0},
      {"name": "Control 10", "weight": 1.5, "grade": 5.8},
      {"name": "Examen", "weight": 30.0, "grade": 5.9},
    ],
  },
  {
    id: "excel-iic1103", name: "Introducción a la Programación", code: "IIC1103", credits: 10, room: "", color: "#b7d7f5", semester: "2025-2", roundToTenth: true, importedNote: 7.0, curriculumId: "iic1103",
    assessments: [
      {"name": "I1", "weight": 15.0, "grade": 7.0},
      {"name": "I2", "weight": 15.0, "grade": 7.0},
      {"name": "T1", "weight": 10.0, "grade": 7.0},
      {"name": "T2", "weight": 10.0, "grade": 7.0},
      {"name": "T3", "weight": 10.0, "grade": 7.0},
      {"name": "Examen", "weight": 30.0, "grade": 6.9},
      {"name": "Participación", "weight": 10.0, "grade": 7.0},
    ],
  },
  {
    id: "excel-ttf118", name: "Esperanza Cristiana", code: "TTF118", credits: 10, room: "", color: "#b7d7f5", semester: "2025-2", roundToTenth: true, importedNote: 7.0, curriculumId: "ttf118",
    assessments: [
      {"name": "Prueba 1", "weight": 20.0, "grade": 7.0},
      {"name": "Prueba 2", "weight": 30.0, "grade": 7.0},
      {"name": "Prueba 3", "weight": 20.0, "grade": 7.0},
      {"name": "Prueba 4", "weight": 30.0, "grade": 7.0},
    ],
  },
  {
    id: "excel-dpt7060-atletismo-2025-2", curriculumId: "dpt7060-atletismo-2025-2", name: "Selección de Atletismo Hombres", code: "DPT7060", credits: 5, room: "", color: "#b9e4cf", semester: "2025-2", roundToTenth: true, importedNote: 7.0,
    assessments: [
      {"name": "Nota curso", "weight": 100, "grade": 7.0},
    ],
  },
  {
    id: "excel-mat1630", name: "Cálculo III", code: "MAT1630", credits: 10, room: "", color: "#b7d7f5", semester: "2026-1", roundToTenth: true, importedNote: 6.7, curriculumId: "mat1630",
    assessments: [
      {"name": "I1", "weight": 28.571428571429, "grade": 6.1},
      {"name": "I2", "weight": 28.571428571429, "grade": 6.9},
      {"name": "I3", "weight": 28.571428571429, "grade": 6.9},
      {"name": "Lab 1", "weight": 3.571428571429, "grade": 7.0},
      {"name": "Lab 2", "weight": 3.571428571429, "grade": 7.0},
      {"name": "Lab 3", "weight": 3.571428571429, "grade": 7.0},
      {"name": "Lab 4", "weight": 3.571428571429, "grade": 7.0},
    ],
  },
  {
    id: "excel-fis1523", name: "Termodinámica", code: "FIS1523", credits: 10, room: "", color: "#b7d7f5", semester: "2026-1", roundToTenth: true, importedNote: 6.2, curriculumId: "fis1523",
    assessments: [
      {"name": "I1", "weight": 21.0, "grade": 6.7},
      {"name": "I2", "weight": 21.0, "grade": 6.5},
      {"name": "Examen", "weight": 28.0, "grade": 4.8},
      {"name": "Laboratorio", "weight": 30.0, "grade": 6.9},
    ],
  },
  {
    id: "excel-mat1640", name: "Ecuaciones Diferenciales", code: "MAT1640", credits: 10, room: "", color: "#b7d7f5", semester: "2026-1", roundToTenth: true, importedNote: 6.2, curriculumId: "mat1640",
    assessments: [
      {"name": "I1", "weight": 20.0, "grade": 6.1},
      {"name": "I2", "weight": 20.0, "grade": 6.5},
      {"name": "I3", "weight": 20.0, "grade": 5.4},
      {"name": "Lab 1", "weight": 2.5, "grade": 7.0},
      {"name": "Lab 2", "weight": 2.5, "grade": 7.0},
      {"name": "Lab 3", "weight": 2.5, "grade": 6.5},
      {"name": "Lab 4", "weight": 2.5, "grade": 6.5},
      {"name": "Examen", "weight": 30.0, "grade": 6.5},
    ],
  },
  {
    id: "excel-iic1005", name: "Computación: Ciencia y Tecnología", code: "IIC1005", credits: 10, room: "", color: "#b7d7f5", semester: "2026-1", roundToTenth: true, importedNote: 7.0, curriculumId: "iic1005",
    assessments: [
      {"name": "Nota Final", "weight": 100, "grade": 7.0},
    ],
  },
  {
    id: "excel-eti188", name: "Ética para Ingeniería", code: "ETI188", credits: 10, room: "", color: "#b7d7f5", semester: "2026-1", roundToTenth: true, importedNote: 6.6, curriculumId: "eti188",
    assessments: [
      {"name": "Evaluación 1", "weight": 23.333333333333, "grade": 6.9},
      {"name": "Evaluación 2", "weight": 23.333333333333, "grade": 6.2},
      {"name": "Evaluación 3", "weight": 23.333333333333, "grade": 7.0},
      {"name": "Trabajo Final", "weight": 30.0, "grade": 6.4},
    ],
  },
  {
    id: "excel-dpt7060-atletismo-2026-1", curriculumId: "dpt7060-atletismo-2026-1", name: "Selección de Atletismo Hombres", code: "DPT7060", credits: 5, room: "", color: "#b9e4cf", semester: "2026-1", roundToTenth: true, importedNote: 7.0,
    assessments: [
    ],
  },
  {
    id: "excel-eyp1113", name: "Probabilidades y Estadística", code: "EYP1113", credits: 10, room: "", color: "#b7d7f5", semester: "2026-2", roundToTenth: true, importedNote: 5.6, curriculumId: "eyp1113", bonus: 0.21375,
    assessments: [
      {"name": "I1", "weight": 0, "grade": 5.3},
      {"name": "I2", "weight": 0, "grade": 6.1},
      {"name": "I3", "weight": 0, "grade": 4.0},
      {"name": "I4", "weight": 0, "grade": 5.5},
      {"name": "Taller 1", "weight": 0, "grade": 6.3},
      {"name": "Taller 2", "weight": 0, "grade": 6.3},
      {"name": "NE", "weight": 80.0, "grade": 5.2, "averagedFrom": ["I1", "I2", "I3", "I4"]},
      {"name": "NT", "weight": 20.0, "grade": 6.3, "averagedFrom": ["Taller 1", "Taller 2"]},
    ],
  },
  {
    id: "excel-fis1533", name: "Electricidad y Magnetismo", code: "FIS1533", credits: 10, room: "", color: "#b7d7f5", semester: "2026-2", roundToTenth: true, importedNote: 6.6, curriculumId: "fis1533",
    assessments: [
      {"name": "I1", "weight": 21.0, "grade": 6.7},
      {"name": "I2", "weight": 21.0, "grade": 6.4},
      {"name": "Examen", "weight": 28.0, "grade": 6.7},
      {"name": "Laboratorio", "weight": 30.0, "grade": 6.7},
    ],
  },
  {
    id: "excel-ics1113", name: "Optimización", code: "ICS1113", credits: 10, room: "", color: "#b7d7f5", semester: "2026-2", roundToTenth: true, importedNote: 6.2, curriculumId: "ics1113",
    assessments: [
      {"name": "I1", "weight": 0, "grade": 6.0},
      {"name": "I2", "weight": 0, "grade": 6.2},
      {"name": "Examen", "weight": 0, "grade": 5.7},
      {"name": "Proyecto", "weight": 25.0, "grade": 6.15},
      {"name": "Controles", "weight": 15.0, "grade": 7.0},
      {"name": "NE", "weight": 60.0, "grade": 6.0},
    ],
  },
  {
    id: "excel-muc701", name: "Coro", code: "MUC701", credits: 10, room: "", color: "#b7d7f5", semester: "2026-2", roundToTenth: true, importedNote: 7.0, curriculumId: "muc701",
    assessments: [
      {"name": "Repertorio 1", "weight": 25.0, "grade": 7.0},
      {"name": "Repertorio 2", "weight": 35.0, "grade": 7.0},
      {"name": "Solfeo", "weight": 20.0, "grade": 7.0},
      {"name": "Informe", "weight": 20.0, "grade": 7.0},
    ],
  },
  {
    id: "excel-bio143m", name: "Principios Ecológicos y Medio Ambiente", code: "BIO143M", credits: 10, room: "", color: "#b7d7f5", semester: "2026-2", roundToTenth: true, importedNote: 6.5, curriculumId: "bio143m",
    assessments: [
      {"name": "I1", "weight": 25.0, "grade": 6.2},
      {"name": "I2", "weight": 40.0, "grade": 6.6},
      {"name": "I3", "weight": 35.0, "grade": 6.6},
    ],
  },
  {
    id: "excel-dpt7060-atletismo", curriculumId: "dpt7060-atletismo", name: "Selección de Atletismo Hombres", code: "DPT7060", credits: 5, room: "", color: "#b9e4cf", semester: "2026-2", roundToTenth: true, importedNote: 7.0,
    assessments: [
    ],
  },
  {
    id: "excel-iee2103", name: "Señales y Sistemas", code: "IEE2103", credits: 10, room: "", color: "#b7d7f5", semester: "2027-1", roundToTenth: true, curriculumId: "iee2103", planned: true,
    assessments: [
    ],
  },
  {
    id: "excel-iee2123", name: "Circuitos Eléctricos", code: "IEE2123", credits: 10, room: "", color: "#b7d7f5", semester: "2027-1", roundToTenth: true, curriculumId: "iee2123", planned: true,
    assessments: [
    ],
  },
  {
    id: "excel-iee2113", name: "Teoría Electromagnética", code: "IEE2113", credits: 10, room: "", color: "#b7d7f5", semester: "2027-1", roundToTenth: true, curriculumId: "iee2113", planned: true,
    assessments: [
    ],
  },
  {
    id: "excel-ing2030", name: "Investigación, Innovación y Emprendimiento", code: "ING2030", credits: 10, room: "", color: "#b7d7f5", semester: "2027-1", roundToTenth: true, curriculumId: "ing2030", planned: true,
    assessments: [
    ],
  },
  {
    id: "excel-2027-1-ofg", name: "OFG", code: "", credits: 10, room: "", color: "#b7d7f5", semester: "2027-1", roundToTenth: true, planned: true,
    assessments: [
    ],
  },
  {
    id: "excel-2027-2-ofg", name: "OFG", code: "", credits: 10, room: "", color: "#b7d7f5", semester: "2027-2", roundToTenth: true, planned: true,
    assessments: [
    ],
  },
];

interface WorkbookGroup {
  name: string;
  weight?: number;
  grade?: number | null;
  gradeLabel?: string;
  rows: { label: string; grade?: number | null; points?: number | string | null; weight?: number }[];
}

interface WorkbookSemester {
  semesterAverage: number;
  previousPga: number | null;
  completedCredits: number | null;
  finalPga: number | null;
  groups: WorkbookGroup[];
  issue?: string;
}

export const universityWorkbook: Record<string, WorkbookSemester | undefined> = {
  "2025-1": {
    semesterAverage: 6.24, previousPga: null, completedCredits: null, finalPga: null,
    groups: [
    ],
  },
  "2025-2": {
    semesterAverage: 6.327272727273, previousPga: 6.24, completedCredits: 50, finalPga: 6.29,
    groups: [
      {
        name: "Talleres ICE", grade: 6.9,
        rows: [
          {"label": "1", "grade": 7.0},
          {"label": "2", "grade": 7.0},
          {"label": "3", "grade": 6.0},
          {"label": "4", "grade": 7.0},
          {"label": "5", "grade": 7.0},
          {"label": "6", "grade": 7.0},
          {"label": "7", "grade": 7.0},
          {"label": "8", "grade": 7.0},
          {"label": "9", "grade": 7.0},
          {"label": "10", "grade": 7.0},
        ],
      },
      {
        name: "Informes Lab · Dinámica", weight: 70.0,
        rows: [
          {"label": "0", "grade": 7.0},
          {"label": "1", "grade": 7.0},
          {"label": "2", "grade": 6.8},
          {"label": "3", "grade": 7.0},
          {"label": "4", "grade": 6.9},
          {"label": "5", "grade": 7.0},
        ],
      },
      {
        name: "Controles Lab · Dinámica", weight: 10.0,
        rows: [
          {"label": "1", "grade": 7.0},
          {"label": "2", "grade": 5.0},
          {"label": "3", "grade": 7.0},
          {"label": "4", "grade": 7.0},
          {"label": "5", "grade": 7.0},
        ],
      },
      {
        name: "Evaluación de pares · Dinámica", weight: 20.0, grade: 6.805, gradeLabel: "Promedio del laboratorio",
        rows: [
          {"label": "0", "grade": null},
          {"label": "1", "grade": 4.0},
          {"label": "2", "grade": 7.0},
          {"label": "3", "grade": 7.0},
          {"label": "4", "grade": 7.0},
          {"label": "5", "grade": 7.0},
        ],
      },
      {
        name: "Taller ICS", grade: 6.758,
        rows: [
          {"label": "Video", "grade": 6.6, "weight": 20.0},
          {"label": "Ensayo in situ", "grade": 6.73, "weight": 30.0},
          {"label": "Ensayo ex situ", "grade": 6.73, "weight": 30.0},
          {"label": "Actividades", "grade": 7.0, "weight": 20.0},
        ],
      },
    ],
  },
  "2026-1": {
    semesterAverage: 6.581818181818, previousPga: 6.29, completedCredits: 160, finalPga: 6.3875,
    groups: [
      {
        name: "Informes Lab", weight: 70.0,
        rows: [
          {"label": "1", "grade": 6.6},
          {"label": "2", "grade": 6.9},
          {"label": "3", "grade": 7.0},
          {"label": "4", "grade": 6.9},
          {"label": "5", "grade": 6.7},
        ],
      },
      {
        name: "Controles Lab", weight: 10.0,
        rows: [
          {"label": "1", "grade": 7.0},
          {"label": "2", "grade": 7.0},
          {"label": "3", "grade": 7.0},
          {"label": "4", "grade": 7.0},
          {"label": "5", "grade": 7.0},
        ],
      },
      {
        name: "Evaluación de pares Lab", weight: 20.0, grade: 6.874, gradeLabel: "Promedio del laboratorio",
        rows: [
          {"label": "1", "grade": 7.0},
          {"label": "2", "grade": 7.0},
          {"label": "3", "grade": 7.0},
          {"label": "4", "grade": 7.0},
          {"label": "5", "grade": null},
        ],
      },
      {
        name: "Exámenes auxiliares",
        rows: [
          {"label": "Ex EDO", "grade": 6.0},
          {"label": "Ex Termo", "grade": 6.5},
        ],
      },
      {
        name: "Exploratorio",
        rows: [
          {"label": "Coins", "points": 100},
        ],
      },
    ],
  },
  "2026-2": {
    semesterAverage: 6.436363636364, previousPga: 6.3875, completedCredits: 210, finalPga: 6.4,
    groups: [
      {
        name: "Informes Lab", weight: 70.0,
        rows: [
          {"label": "1", "grade": 6.6},
          {"label": "2", "grade": 7.0},
          {"label": "3", "grade": 6.92},
          {"label": "4", "grade": 6.7},
          {"label": "5", "grade": 6.17},
        ],
      },
      {
        name: "Controles Lab", weight: 10.0,
        rows: [
          {"label": "1", "grade": 7.0},
          {"label": "2", "grade": 7.0},
          {"label": "3", "grade": 5.0},
          {"label": "4", "grade": 7.0},
          {"label": "5", "grade": 7.0},
        ],
      },
      {
        name: "Evaluación de pares Lab", weight: 20.0, grade: 6.7346, gradeLabel: "Promedio del laboratorio",
        rows: [
          {"label": "1", "grade": 7.0},
          {"label": "2", "grade": 7.0},
          {"label": "3", "grade": 7.0},
          {"label": "4", "grade": 7.0},
          {"label": "5", "grade": 7.0},
        ],
      },
      {
        name: "Controles Opti", grade: 7.0,
        rows: [
          {"label": "1", "points": 2},
          {"label": "2", "points": 2},
          {"label": "3", "points": 1},
          {"label": "4", "points": 2},
          {"label": "5", "points": 2},
          {"label": "6", "points": "x"},
          {"label": "7", "points": 2},
          {"label": "8", "points": 2},
          {"label": "9", "points": 1},
          {"label": "10", "points": 2},
          {"label": "11", "points": 2},
          {"label": "12", "points": 2},
          {"label": "13", "points": 0},
        ],
      },
      {
        name: "Proyecto Opti", grade: 6.15,
        rows: [
          {"label": "Entrega 1", "grade": 6.1, "weight": 15.0},
          {"label": "Entrega 2", "grade": 6.5, "weight": 15.0},
          {"label": "Entrega 3", "grade": 6.4, "weight": 30.0},
          {"label": "Entrega 4", "grade": 6.4, "weight": 20.0},
          {"label": "Presentación", "grade": 5.3, "weight": 20.0},
        ],
      },
    ],
  },
  "2027-1": {
    semesterAverage: 0.0, previousPga: 6.4, completedCredits: 265, finalPga: 4.753488372093,
    issue: "El promedio del semestre aparece como 0 en una plantilla sin notas de ramos. El PGA del archivo omite el cuarto semestre. Los bloques auxiliares están separados de los ramos.",
    groups: [
      {
        name: "Informes Lab", weight: 70.0,
        rows: [
          {"label": "1", "grade": 6.6},
          {"label": "2", "grade": 7.0},
          {"label": "3", "grade": null},
          {"label": "4", "grade": 6.7},
          {"label": "5", "grade": null},
        ],
      },
      {
        name: "Controles Lab", weight: 10.0,
        rows: [
          {"label": "1", "grade": 7.0},
          {"label": "2", "grade": 7.0},
          {"label": "3", "grade": 5.0},
          {"label": "4", "grade": 7.0},
          {"label": "5", "grade": 7.0},
        ],
      },
      {
        name: "Evaluación de pares Lab", weight: 20.0, grade: 6.796666666667, gradeLabel: "Promedio del laboratorio",
        rows: [
          {"label": "1", "grade": 7.0},
          {"label": "2", "grade": 7.0},
          {"label": "3", "grade": 7.0},
          {"label": "4", "grade": 7.0},
          {"label": "5", "grade": 7.0},
        ],
      },
      {
        name: "Controles Opti", grade: 5.2,
        rows: [
          {"label": "1", "points": 2},
          {"label": "2", "points": 2},
          {"label": "3", "points": 1},
          {"label": "4", "points": 2},
          {"label": "5", "points": 2},
          {"label": "6", "points": "x"},
          {"label": "7", "points": 2},
          {"label": "8", "points": 2},
          {"label": "9", "points": 1},
          {"label": "10", "points": null},
          {"label": "11", "points": null},
          {"label": "12", "points": null},
          {"label": "13", "points": null},
        ],
      },
      {
        name: "Proyecto Opti", grade: 3.795,
        rows: [
          {"label": "Entrega 1", "grade": 6.1, "weight": 15.0},
          {"label": "Entrega 2", "grade": 6.4, "weight": 15.0},
          {"label": "Entrega 3", "grade": 6.4, "weight": 30.0},
          {"label": "Entrega 4", "grade": null, "weight": 20.0},
          {"label": "Presentación", "grade": null, "weight": 20.0},
        ],
      },
    ],
  },
  "2027-2": {
    semesterAverage: 0.0, previousPga: 4.753488372093, completedCredits: 210, finalPga: 4.753488372093,
    issue: "El promedio del semestre aparece como 0 en una plantilla sin notas de ramos. El PGA del archivo omite el cuarto semestre. Los bloques auxiliares están separados de los ramos. La hoja repite los auxiliares de 5 Sem y contiene cuatro cupos sin nombre.",
    groups: [
      {
        name: "Informes Lab", weight: 70.0,
        rows: [
          {"label": "1", "grade": 6.6},
          {"label": "2", "grade": 7.0},
          {"label": "3", "grade": null},
          {"label": "4", "grade": 6.7},
          {"label": "5", "grade": null},
        ],
      },
      {
        name: "Controles Lab", weight: 10.0,
        rows: [
          {"label": "1", "grade": 7.0},
          {"label": "2", "grade": 7.0},
          {"label": "3", "grade": 5.0},
          {"label": "4", "grade": 7.0},
          {"label": "5", "grade": 7.0},
        ],
      },
      {
        name: "Evaluación de pares Lab", weight: 20.0, grade: 6.796666666667, gradeLabel: "Promedio del laboratorio",
        rows: [
          {"label": "1", "grade": 7.0},
          {"label": "2", "grade": 7.0},
          {"label": "3", "grade": 7.0},
          {"label": "4", "grade": 7.0},
          {"label": "5", "grade": 7.0},
        ],
      },
      {
        name: "Controles Opti", grade: 5.2,
        rows: [
          {"label": "1", "points": 2},
          {"label": "2", "points": 2},
          {"label": "3", "points": 1},
          {"label": "4", "points": 2},
          {"label": "5", "points": 2},
          {"label": "6", "points": "x"},
          {"label": "7", "points": 2},
          {"label": "8", "points": 2},
          {"label": "9", "points": 1},
          {"label": "10", "points": null},
          {"label": "11", "points": null},
          {"label": "12", "points": null},
          {"label": "13", "points": null},
        ],
      },
      {
        name: "Proyecto Opti", grade: 3.795,
        rows: [
          {"label": "Entrega 1", "grade": 6.1, "weight": 15.0},
          {"label": "Entrega 2", "grade": 6.4, "weight": 15.0},
          {"label": "Entrega 3", "grade": 6.4, "weight": 30.0},
          {"label": "Entrega 4", "grade": null, "weight": 20.0},
          {"label": "Presentación", "grade": null, "weight": 20.0},
        ],
      },
    ],
  },
};

const makeCurriculumCourse = (id: string, block: CurriculumBlock, sigla: string, name: string, credits: number, status: CurriculumStatus, note: string, semester: string): CurriculumCourse => ({ id, block, sigla, name, credits, status, note, semester });

export const curriculumCourses: CurriculumCourse[] = [
  makeCurriculumCourse('mat1610', 'common', 'MAT1610', 'Cálculo I', 10, 'Cursado', '6.2', '2025-1'),
  makeCurriculumCourse('qim100e', 'common', 'QIM100E', 'Química para Ingeniería', 10, 'Cursado', '6.1', '2025-1'),
  makeCurriculumCourse('mat1203', 'common', 'MAT1203', 'Álgebra Lineal', 10, 'Cursado', '6.4', '2025-1'),
  makeCurriculumCourse('ing1004', 'common', 'ING1004', 'Desafíos de la Ingeniería', 10, 'Cursado', '5.9', '2025-1'),
  makeCurriculumCourse('mat1620', 'common', 'MAT1620', 'Cálculo II', 10, 'Cursado', '5.3', '2025-2'),
  makeCurriculumCourse('ice1514', 'common', 'ICE1514', 'Dinámica', 10, 'Cursado', '6.0', '2025-2'),
  makeCurriculumCourse('fis0154', 'common', 'FIS0154', 'Lab. de Dinámica', 0, 'Cursado', 'A', '2025-2'),
  makeCurriculumCourse('ics1513', 'common', 'ICS1513', 'Introducción a la Economía', 10, 'Cursado', '6.0', '2025-2'),
  makeCurriculumCourse('iic1103', 'common', 'IIC1103', 'Introducción a la Programación', 10, 'Cursado', '7.0', '2025-2'),
  makeCurriculumCourse('mat1630', 'common', 'MAT1630', 'Cálculo III', 10, 'Cursado', '6.7', '2026-1'),
  makeCurriculumCourse('mat1640', 'common', 'MAT1640', 'Ecuaciones Diferenciales', 10, 'Cursado', '6.2', '2026-1'),
  makeCurriculumCourse('fis1523', 'common', 'FIS1523', 'Termodinámica', 10, 'Cursado', '6.2', '2026-1'),
  makeCurriculumCourse('fis0152', 'common', 'FIS0152', 'Lab. de Termodinámica', 0, 'Cursado', 'A', '2026-1'),
  makeCurriculumCourse('eti188', 'common', 'ETI188', 'Ética para Ingeniería', 10, 'Cursado', '6.6', '2026-1'),
  makeCurriculumCourse('iic1005', 'common', 'IIC1005', 'Computación: Ciencia y Tecnología', 10, 'Cursado', '7.0', '2026-1'),
  makeCurriculumCourse('eyp1113', 'common', 'EYP1113', 'Probabilidades y Estadística', 10, 'Cursado', '5.6', '2026-2'),
  makeCurriculumCourse('fis1533', 'common', 'FIS1533', 'Electricidad y Magnetismo', 10, 'Cursado', '6.6', '2026-2'),
  makeCurriculumCourse('fis0153', 'common', 'FIS0153', 'Lab. de Electricidad y Magnetismo', 0, 'Cursado', 'A', '2026-2'),
  makeCurriculumCourse('bio143m', 'common', 'BIO143M', 'Principios Ecológicos y Medio Ambiente', 10, 'Cursado', '6.5', '2026-2'),
  makeCurriculumCourse('ing2030', 'common', 'ING2030', 'Investigación, Innovación y Emprendimiento', 10, 'Pendiente', '', '2027-1'),
  makeCurriculumCourse('iee2103', 'major', 'IEE2103', 'Señales y Sistemas', 10, 'Pendiente', '', '2027-1'),
  makeCurriculumCourse('iee2123', 'major', 'IEE2123', 'Circuitos Eléctricos', 10, 'Pendiente', '', '2027-1'),
  makeCurriculumCourse('iee2113', 'major', 'IEE2113', 'Teoría Electromagnética', 10, 'Pendiente', '', '2027-1'),
  makeCurriculumCourse('iee2183', 'major', 'IEE2183', 'Lab. de Mediciones Eléctricas', 5, 'Pendiente', '', '2027-2'),
  makeCurriculumCourse('iee2413', 'major', 'IEE2413', 'Electrónica', 10, 'Pendiente', '', '2027-2'),
  makeCurriculumCourse('iee2713', 'major', 'IEE2713', 'Sistemas Digitales', 10, 'Pendiente', '', '2027-2'),
  makeCurriculumCourse('iee2473', 'major', 'IEE2473', 'Lab. de Electrónica Analógica y Digital', 5, 'Pendiente', '', '2028-1'),
  makeCurriculumCourse('iee2613', 'major', 'IEE2613', 'Control Automático', 10, 'Pendiente', '', '2028-1'),
  makeCurriculumCourse('iee2213', 'major', 'IEE2213', 'Máquinas Eléctricas', 10, 'Pendiente', '', '2028-2'),
  makeCurriculumCourse('iee2513', 'major', 'IEE2513', 'Comunicaciones', 10, 'Pendiente', '', '2028-2'),
  makeCurriculumCourse('iee2913', 'major', 'IEE2913', 'Diseño Eléctrico Capstone', 10, 'Pendiente', '', '2029-1'),
  makeCurriculumCourse('ics1113', 'minor', 'ICS1113', 'Optimización', 10, 'Cursado', '6.2', '2026-2'),
  makeCurriculumCourse('ics2123', 'minor', 'ICS2123', 'Modelos Estocásticos', 10, 'Pendiente', '', '2027-1'),
  makeCurriculumCourse('ics2523', 'minor', 'ICS2523', 'Microeconomía', 10, 'Pendiente', '', '2027-2'),
  makeCurriculumCourse('ics2613', 'minor', 'ICS2613', 'Contabilidad y Control de Gestión', 10, 'Pendiente', '', '2028-1'),
  makeCurriculumCourse('ics2813', 'minor', 'ICS2813', 'Organización y Comportamiento en la Empresa', 10, 'Pendiente', '', '2028-2'),
  makeCurriculumCourse('fil2001', 'ofg', 'FIL2001', 'Filosofía: ¿Para Qué?', 10, 'Cursado', '6.6', '2025-1'),
  makeCurriculumCourse('ttf118', 'ofg', 'TTF118', 'Esperanza Cristiana', 10, 'Cursado', '7.0', '2025-2'),
  makeCurriculumCourse('muc701', 'ofg', 'MUC701', 'Coro', 10, 'Cursado', '7.0', '2026-2'),
  makeCurriculumCourse('dpt7060-atletismo-2025-2', 'ofg', 'DPT7060', 'Selección de Atletismo Hombres', 5, 'Cursado', '7.0', '2025-2'),
  makeCurriculumCourse('dpt7060-atletismo-2026-1', 'ofg', 'DPT7060', 'Selección de Atletismo Hombres', 5, 'Cursado', '7.0', '2026-1'),
  makeCurriculumCourse('dpt7060-atletismo', 'ofg', 'DPT7060', 'Selección de Atletismo Hombres', 5, 'Cursado', '7.0', '2026-2'),
  makeCurriculumCourse('dpt7060-libre', 'ofg', 'DPT7060 x2', 'Libre Disposición', 10, 'Cursado', '7.0', '2025-2'),
  makeCurriculumCourse('dpt7060-pendiente', 'ofg', 'DPT7060', 'Deporte / actividad libre', 5, 'Pendiente', '', '2027-1'),
  makeCurriculumCourse('agl253', 'ofg', 'AGL253', 'Apicultura Sustentable', 10, 'Pendiente', '', '2027-1'),
  makeCurriculumCourse('ciencias-sociales', 'ofg', 'OFG', 'Ciencias Sociales', 10, 'Pendiente', '', '2027-2'),
  makeCurriculumCourse('der110e', 'ofg', 'DER110E', 'Razón y Fe', 10, 'Pendiente', '', '2028-2'),
  makeCurriculumCourse('ics3413', 'title', 'ICS3413', 'Finanzas', 10, 'Pendiente', '', '2028-2'),
  makeCurriculumCourse('ics3213', 'title', 'ICS3213', 'Gestión de Operaciones', 10, 'Pendiente', '', '2029-1'),
  makeCurriculumCourse('ics3313', 'title', 'ICS3313', 'Marketing', 10, 'Pendiente', '', '2029-1'),
  makeCurriculumCourse('iee3002', 'title', 'IEE3002', 'Optimización Avanzada en Ing. Eléctrica', 10, 'Pendiente', '', '2029-2'),
  makeCurriculumCourse('iee3702', 'title', 'IEE3702', 'Procesamiento Avanzado de Señales', 10, 'Pendiente', '', '2029-2'),
  makeCurriculumCourse('iee3610', 'title', 'IEE3610', 'Sistemas Dinámicos', 10, 'Pendiente', '', '2029-2'),
  makeCurriculumCourse('iee3112', 'title', 'IEE3112', 'Proyecto Final de Ing. Eléctrica', 10, 'Pendiente', '', '2030-1'),
  makeCurriculumCourse('ics3913', 'title', 'ICS3913', 'Evaluación de Proyectos', 10, 'Pendiente', '', '2030-1'),
  makeCurriculumCourse('vra100c', 'requirements', 'VRA100C', 'ECE', 0, 'Cursado', 'A', '2025-1'),
  makeCurriculumCourse('vra3010', 'requirements', 'VRA3010', 'English ALTE 3', 0, 'Cursado', 'A', '2025-1'),
  makeCurriculumCourse('vra4000', 'requirements', 'VRA4000', 'Integridad Académica', 0, 'Cursado', 'A', '2025-1'),
  makeCurriculumCourse('e1', 'requirements', 'E1', 'Examen de Competencias', 0, 'Pendiente', '', '2027-1'),
  makeCurriculumCourse('ing1001-practice', 'requirements', 'ING1001', 'Práctica I', 0, 'Pendiente', '', '2027-2'),
  makeCurriculumCourse('ing2001-practice', 'requirements', 'ING2001', 'Práctica II', 0, 'Pendiente', '', '2030-1'),
];

export const cutoffData = [
  { university: 'Pontificia Universidad Católica', career: 'Ingeniería', cutoff: 942, year: 2025, delta: 18 },
  { university: 'Universidad de Chile', career: 'Ingeniería Civil', cutoff: 938, year: 2025, delta: 14 },
  { university: 'Universidad de Concepción', career: 'Medicina', cutoff: 956, year: 2025, delta: 32 },
  { university: 'Universidad Adolfo Ibáñez', career: 'Ingeniería Comercial', cutoff: 875, year: 2025, delta: -49 },
];
