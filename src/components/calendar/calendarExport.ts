import { entryColor, entrySpan, nextOccurrence, shiftDate } from './calendarEntries';
import type { CalendarEntry } from './calendarEntries';
import { daysUntil } from './studyPlan';

const escapeText = (text: string) => text.replace(/\\/g, '\\\\').replace(/\r\n|\r|\n/g, '\\n').replace(/[,;]/g, '\\$&');
const utcStamp = (date: Date) => date.toISOString().replace(/[-:]|\.\d{3}/g, '');
const dateStamp = (date: string) => date.replace(/-/g, '');

function foldLine(line: string) {
  const encoder = new TextEncoder();
  const segments: string[] = [];
  let segment = '';
  let length = 0;
  for (const character of line) {
    const bytes = encoder.encode(character).length;
    if (length + bytes > 75) {
      segments.push(segment);
      segment = ' ';
      length = 1;
    }
    segment += character;
    length += bytes;
  }
  return [...segments, segment].join('\r\n');
}

export function buildCalendarFile(entries: CalendarEntry[], today: string, now = new Date()) {
  const stamp = utcStamp(now);
  const items = entries.flatMap((entry) => {
    if (entry.task) return [];
    const { allDay, lastDate, endDate } = entrySpan(entry);
    const details = entry.details;
    const repeats = Boolean(details?.recurrence.length);
    const start = repeats
      ? nextOccurrence(entry, shiftDate(today, -daysUntil(entry.date, lastDate)))
      : lastDate >= today ? entry.date : undefined;
    if (!start) return [];

    const end = shiftDate(start, daysUntil(entry.date, endDate));
    const startTime = start + 'T' + entry.start + ':00';
    const endTime = end + 'T' + entry.end + ':00';
    const summary = details?.summary ?? entry.title;
    const reminder = details?.reminders.overrides[0];
    const lines = [
      'BEGIN:VEVENT',
      'UID:' + escapeText(entry.id + '@claudelendario.local'),
      'DTSTAMP:' + stamp,
      'SUMMARY:' + escapeText(summary),
      'COLOR:' + entryColor(entry).name,
      'TRANSP:' + (details?.transparency === 'transparent' ? 'TRANSPARENT' : 'OPAQUE'),
    ];
    if (allDay) {
      lines.push('DTSTART;VALUE=DATE:' + dateStamp(start), 'DTEND;VALUE=DATE:' + dateStamp(end));
    } else if (repeats) {
      // Floating times retain the local class hour when importing into a calendar in the same zone.
      lines.push('DTSTART:' + dateStamp(startTime).replace(/:/g, ''));
      if (endTime > startTime) lines.push('DTEND:' + dateStamp(endTime).replace(/:/g, ''));
    } else {
      lines.push('DTSTART:' + utcStamp(new Date(details?.start.dateTime ?? startTime)));
      if (endTime > startTime) lines.push('DTEND:' + utcStamp(new Date(details?.end.dateTime ?? endTime)));
    }
    const location = details?.location ?? entry.location;
    if (location) lines.push('LOCATION:' + escapeText(location));
    if (details?.description) lines.push('DESCRIPTION:' + escapeText(details.description));
    lines.push(...(details?.recurrence ?? []));
    if (reminder) {
      lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + escapeText(summary),
        'TRIGGER:' + (reminder.minutes ? '-PT' + reminder.minutes + 'M' : 'PT0M'), 'END:VALARM');
    }
    return [[...lines, 'END:VEVENT']];
  });
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ClaudelendarioPro//Calendario//ES', 'CALSCALE:GREGORIAN',
    ...items.flat(), 'END:VCALENDAR'];
  return { count: items.length, text: lines.map(foldLine).join('\r\n') + '\r\n' };
}

export function downloadCalendarFile(text: string, today: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/calendar;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'Claudelendario-' + today + '.ics';
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
