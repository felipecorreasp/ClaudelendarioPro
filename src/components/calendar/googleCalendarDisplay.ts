import type { GoogleEvent } from '@/services/googleCalendar';
import type { DisplayEntry } from './calendarEntries';
import { dateKey } from './studyPlan';

const clock = (date: Date) => [date.getHours(), date.getMinutes()].map((part) => String(part).padStart(2, '0')).join(':');

export function googleDisplayEntries(events: GoogleEvent[], days: Date[]): DisplayEntry[] {
  return events.flatMap<DisplayEntry>((event) => {
    const { start, end } = event;
    if (!start || !end || event.status === 'cancelled') return [];
    const entry = {
      id: 'google:' + event.id, title: event.summary || 'Sin título', location: event.location,
      category: 'Personal' as const, color: 'lavender' as const,
    };
    if (start.date && end.date) {
      const first = start.date;
      const last = end.date;
      return days.map(dateKey).filter((day) => day >= first && day < last)
        .map((date) => ({ ...entry, date, allDay: true, start: '00:00', end: '24:00' }));
    }
    if (!start.dateTime || !end.dateTime) return [];
    const first = new Date(start.dateTime);
    const last = new Date(end.dateTime);
    if (!Number.isFinite(first.getTime()) || !Number.isFinite(last.getTime()) || first >= last) return [];
    return days.flatMap((day) => {
      const midnight = new Date(day.getFullYear(), day.getMonth(), day.getDate());
      const tomorrow = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1);
      if (last <= midnight || first >= tomorrow) return [];
      return [{ ...entry, date: dateKey(day), allDay: false,
        start: first <= midnight ? '00:00' : clock(first), end: last >= tomorrow ? '24:00' : clock(last) }];
    });
  });
}
