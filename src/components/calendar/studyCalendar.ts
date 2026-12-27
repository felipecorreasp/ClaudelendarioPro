import { displayEntries, nextOccurrence, shiftDate } from './calendarEntries';
import type { CalendarEntry } from './calendarEntries';
import { dateKey } from './studyPlan';

export function studyEntries(entries: CalendarEntry[], days: Date[]) {
  const events = entries.filter((entry) => !entry.task && entry.details?.transparency !== 'transparent');
  const afterWeek = shiftDate(dateKey(days[days.length - 1]), 1);
  return [...displayEntries(events, days), ...events.flatMap((entry) => {
    if (entry.category !== 'Evaluaciones') return [];
    const date = nextOccurrence(entry, afterWeek);
    return date ? [{ ...entry, date }] : [];
  })];
}
