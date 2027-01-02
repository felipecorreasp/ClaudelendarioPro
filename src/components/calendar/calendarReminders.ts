import { occurrenceDates } from './calendarEntries';
import type { CalendarEntry } from './calendarEntries';
import { dateKey, studyBlocksInRange } from './studyPlan';
import type { StudyState } from './studyPlan';

export function dueCalendarReminders(entries: CalendarEntry[], from: number, now: number) {
  const due = new Map<string, { key: string; title: string }>();
  for (const entry of entries) {
    for (const reminder of entry.details?.reminders.overrides ?? []) {
      if (!Number.isFinite(reminder.minutes) || reminder.minutes < 0) continue;
      const lead = reminder.minutes * 60_000;
      const firstDay = dateKey(new Date(from + lead));
      const lastDay = dateKey(new Date(now + lead));
      for (const date of occurrenceDates(entry, firstDay, lastDay)) {
        const start = entry.details?.start;
        const time = start?.date ? '00:00' : entry.start;
        const dateTime = date === entry.date && start?.dateTime ? start.dateTime : date + 'T' + time;
        const trigger = new Date(dateTime).getTime() - lead;
        if (!Number.isFinite(trigger) || trigger < from || trigger > now) continue;
        const key = entry.id + ':' + trigger;
        due.set(key, { key, title: entry.title });
      }
    }
  }
  return [...due.values()];
}

export function dueStudyBlocks(state: StudyState, from: number, now: number) {
  if (!state.settings.reminders || from > now) return [];
  return studyBlocksInRange(state, dateKey(new Date(from)), dateKey(new Date(now))).filter((block) => {
    const trigger = new Date(block.date + 'T' + block.start).getTime();
    return trigger >= from && trigger <= now;
  });
}
