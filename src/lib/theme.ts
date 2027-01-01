import type { CSSProperties } from 'react';
import type { UserPreferences } from '@/types';

export const paletteAccents = { clean: '#3413b7', classic: '#b9744f' } as const;

export function themeStyle({ palette, customAccent }: Pick<UserPreferences, 'palette' | 'customAccent'>): CSSProperties {
  const accent = palette === 'custom' && /^#[\da-f]{6}$/i.test(customAccent)
    ? customAccent
    : palette === 'classic' ? paletteAccents.classic : paletteAccents.clean;
  const channels = [1, 3, 5].map((offset) => parseInt(accent.slice(offset, offset + 2), 16) / 255)
    .map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  const luminance = channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
  const lightInk = 1.05 / (luminance + 0.05) >= (luminance + 0.05) / 0.05;

  return { '--accent': accent, '--on-accent': lightInk ? 'var(--ink-on-dark)' : 'var(--ink-on-light)' } as CSSProperties;
}
