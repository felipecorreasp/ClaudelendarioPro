export function readStoredValue<T>(key: string, fallback: T): T {
  try {
    const storedValue = localStorage.getItem(key);
    return storedValue ? (JSON.parse(storedValue) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function writeStoredValue<T>(key: string, value: T): void {
  localStorage.setItem(key, JSON.stringify(value));
  if (key.startsWith('claudelendario-')) {
    window.dispatchEvent(new Event('claudelendario-storage-change'));
  }
}

export function getLocalAppState(): Record<string, string> {
  const state: Record<string, string> = {};
  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index);
    if (!key?.startsWith('claudelendario-')) continue;
    const value = localStorage.getItem(key);
    if (value === null) continue;

    try {
      JSON.parse(value);
      state[key] = value;
    } catch {
      state[key] = JSON.stringify(value) ?? '""';
    }
  }
  return state;
}

export function replaceLocalAppState(state: unknown): void {
  if (typeof state !== 'object' || state === null || Array.isArray(state)) {
    throw new Error('El respaldo en la nube contiene datos no válidos.');
  }

  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(state)) {
    if (!key.startsWith('claudelendario-') || typeof value !== 'string') {
      throw new Error('El respaldo en la nube contiene datos no válidos.');
    }
    entries.push([key, value]);
  }

  for (let index = localStorage.length - 1; index >= 0; index -= 1) {
    const key = localStorage.key(index);
    if (key?.startsWith('claudelendario-')) localStorage.removeItem(key);
  }
  for (const [key, value] of entries) {
    localStorage.setItem(key, value);
  }
}
