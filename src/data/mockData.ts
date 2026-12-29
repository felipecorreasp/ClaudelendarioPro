import type { CalendarEvent } from '@/types';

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
