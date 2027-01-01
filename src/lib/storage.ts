const syncPrefix = 'claudelendario-sync:';
const metadataKey = syncPrefix + 'metadata';
const appPrefix = 'claudelendario-';
const navigationPrefix = 'claudelendario:ui:';
const absentDefaults = new Map<string, string>();

export const appStorageChange = 'claudelendario-storage-change';
export const isAppStorageKey = (key: string | null): key is string =>
  key !== null && key.startsWith(appPrefix) && !key.startsWith(syncPrefix);

export interface AppSnapshot {
  state: Record<string, string>;
  updated_at: string | null;
}

interface SyncMetadata {
  updated_at: string | null;
  ownerId: string | null;
  linkedUsers: string[];
  linking: boolean;
  lastSyncedAt?: string | null;
}

const emptyMetadata: SyncMetadata = { updated_at: null, ownerId: null, linkedUsers: [], linking: false };

export function readStoredValue<T>(key: string, fallback: T): T {
  try {
    const storedValue = localStorage.getItem(key);
    if (storedValue === null && isAppStorageKey(key)) {
      const value = JSON.stringify(fallback);
      if (value !== undefined) absentDefaults.set(key, value);
    }
    return storedValue ? (JSON.parse(storedValue) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function writeStoredValue<T>(key: string, value: T): void {
  const serialized = JSON.stringify(value);
  if (serialized === undefined) return;
  const previous = localStorage.getItem(key);
  const relevant = isAppStorageKey(key);
  if (previous === serialized || (relevant && previous === null && absentDefaults.get(key) === serialized)) return;
  localStorage.setItem(key, serialized);
  if (relevant) {
    absentDefaults.delete(key);
    stampLocalSnapshot(nextUpdatedAt(readSyncMetadata().updated_at));
    window.dispatchEvent(new CustomEvent(appStorageChange, { detail: { key } }));
  }
}

export function getLocalAppState(): Record<string, string> {
  const state: Record<string, string> = {};
  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index);
    if (!isAppStorageKey(key)) continue;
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

export function parseAppState(state: unknown): Record<string, string> {
  if (typeof state !== 'object' || state === null || Array.isArray(state)) {
    throw new Error('El respaldo en la nube contiene datos no válidos.');
  }

  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(state)) {
    if (!isAppStorageKey(key) || typeof value !== 'string') {
      throw new Error('El respaldo en la nube contiene datos no válidos.');
    }
    try {
      JSON.parse(value);
    } catch {
      throw new Error('El respaldo en la nube contiene un valor JSON no válido.');
    }
    result[key] = value;
  }
  return result;
}

function replaceAppValues(state: Record<string, string>) {
  for (let index = localStorage.length - 1; index >= 0; index -= 1) {
    const key = localStorage.key(index);
    // Keep matching entries and free space before writing replacements or rolling back.
    if (isAppStorageKey(key) && localStorage.getItem(key) !== state[key]) localStorage.removeItem(key);
  }
  for (const [key, value] of Object.entries(state)) {
    if (localStorage.getItem(key) !== value) localStorage.setItem(key, value);
  }
  absentDefaults.clear();
}

function clearAppValues() {
  for (let index = localStorage.length - 1; index >= 0; index -= 1) {
    const key = localStorage.key(index);
    if (isAppStorageKey(key)) localStorage.removeItem(key);
  }
  absentDefaults.clear();
}

export const readSyncMetadata = () => readStoredValue<SyncMetadata>(metadataKey, emptyMetadata);
export const isSyncMetadataKey = (key: string | null) => key === metadataKey || key === null;

function updateSyncMetadata(update: Partial<SyncMetadata>) {
  localStorage.setItem(metadataKey, JSON.stringify({ ...readSyncMetadata(), ...update }));
}

export function updatedAtTime(value: string | null) {
  const parsed = value === null ? Number.NaN : Date.parse(value);
  return Number.isFinite(parsed) ? parsed : -Infinity;
}

export function nextUpdatedAt(...dates: (string | null)[]) {
  return new Date(Math.max(Date.now(), ...dates.map((date) => updatedAtTime(date) + 1))).toISOString();
}

export function stampLocalSnapshot(updated_at: string | null) {
  updateSyncMetadata({ updated_at: updated_at === null ? null : new Date(updated_at).toISOString() });
}

export const getLocalSnapshot = (): AppSnapshot => ({
  state: getLocalAppState(),
  updated_at: readSyncMetadata().updated_at,
});

export function sameAppState(first: AppSnapshot['state'], second: AppSnapshot['state']) {
  const keys = Object.keys(first);
  return keys.length === Object.keys(second).length && keys.every((key) => first[key] === second[key]);
}

export function applyCloudSnapshot(snapshot: AppSnapshot) {
  const previous = getLocalSnapshot();
  try {
    replaceAppValues(snapshot.state);
    stampLocalSnapshot(snapshot.updated_at);
  } catch (error) {
    replaceAppValues(previous.state);
    throw error;
  }
}

export function applyReviewedLocalState(before: AppSnapshot, state: AppSnapshot['state'], ownerId: string | null) {
  const current = getLocalSnapshot();
  if (readSyncMetadata().ownerId !== ownerId || before.updated_at !== current.updated_at || !sameAppState(before.state, current.state)) {
    return false;
  }
  applyCloudSnapshot({ state, updated_at: nextUpdatedAt(current.updated_at) });
  window.dispatchEvent(new CustomEvent(appStorageChange));
  return true;
}

export function setLinking(linking: boolean) {
  updateSyncMetadata({ linking });
}

export function clearAppStorage() {
  for (let index = localStorage.length - 1; index >= 0; index -= 1) {
    const key = localStorage.key(index);
    if (key?.startsWith(appPrefix) || key?.startsWith(navigationPrefix)) localStorage.removeItem(key);
  }
  for (let index = sessionStorage.length - 1; index >= 0; index -= 1) {
    const key = sessionStorage.key(index);
    if (key?.startsWith(appPrefix)) sessionStorage.removeItem(key);
  }
  absentDefaults.clear();
}

export function markAccountLinked(userId: string, lastSyncedAt: string) {
  const { linkedUsers } = readSyncMetadata();
  updateSyncMetadata({ ownerId: userId, linkedUsers: [...new Set([...linkedUsers, userId])], linking: false,
    lastSyncedAt: new Date(lastSyncedAt).toISOString() });
}

export function claimLocalAccount(userId: string) {
  const { ownerId } = readSyncMetadata();
  if (ownerId && ownerId !== userId) throw new Error('Este navegador tiene datos vinculados a otra cuenta.');
  if (!ownerId) updateSyncMetadata({ ownerId: userId });
}

export function confirmLocalAccountSwitch(previousOwner: string, nextOwner: string) {
  if (previousOwner === nextOwner || readSyncMetadata().ownerId !== previousOwner) return false;
  clearAppValues();
  for (let index = localStorage.length - 1; index >= 0; index -= 1) {
    const key = localStorage.key(index);
    if (key?.startsWith(syncPrefix + 'account:')) localStorage.removeItem(key);
  }
  updateSyncMetadata({ ownerId: nextOwner, updated_at: null, lastSyncedAt: null, linking: false });
  return true;
}
