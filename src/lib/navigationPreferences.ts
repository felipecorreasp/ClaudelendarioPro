type NavigationPreference = 'page' | 'schedule-term' | 'sidebar' | 'onboarding';

// Navigation is a device preference and stays outside the account snapshot.
const prefix = 'claudelendario:ui:';

export function readNavigationPreference(key: NavigationPreference): string | null {
  try {
    return localStorage.getItem(prefix + key);
  } catch {
    return null;
  }
}

export function writeNavigationPreference(key: NavigationPreference, value: string) {
  try {
    localStorage.setItem(prefix + key, value);
  } catch {
    // The current selection still works when browser storage is unavailable.
  }
}
