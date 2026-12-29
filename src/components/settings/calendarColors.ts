import type { CSSProperties } from 'react';
import type { CalendarEvent, UserPreferences } from '@/types';

export const calendarColorOptions = [
  { key: 'blue', label: 'Azul', color: '#5b9bd5' },
  { key: 'coral', label: 'Coral', color: '#dc6558' },
  { key: 'yellow', label: 'Amarillo', color: '#d4a934' },
  { key: 'mint', label: 'Menta', color: '#55ad7f' },
  { key: 'lavender', label: 'Lavanda', color: '#9476cc' },
] as const;

export function calendarColor(colors: UserPreferences['calendarColors'], key: CalendarEvent['color'], fallback: string) {
  const stored = colors?.[key];
  return stored && /^#[0-9a-f]{6}$/i.test(stored) ? stored : fallback;
}

export function calendarColorStyle(colors: UserPreferences['calendarColors']): CSSProperties {
  if (!colors) return {};
  return Object.fromEntries(calendarColorOptions.map(({ key, color }) =>
    [`--settings-calendar-${key}`, calendarColor(colors, key, color)])) as CSSProperties;
}
