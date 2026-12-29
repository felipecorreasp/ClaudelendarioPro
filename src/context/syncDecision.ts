import { sameAppState, updatedAtTime } from '@/lib/storage';
import type { AppSnapshot } from '@/lib/storage';

export type SyncChoice = 'cloud' | 'local';
export type CloudSnapshot = AppSnapshot & { updated_at: string };

export function sameSnapshot(first: AppSnapshot | null, second: AppSnapshot | null) {
  if (first === null || second === null) return first === second;
  return first.updated_at === second.updated_at && sameAppState(first.state, second.state);
}

export function chooseSyncDirection(local: AppSnapshot, cloud: CloudSnapshot | null, lastSyncedAt?: string | null): SyncChoice | 'review' {
  if (!cloud) return 'local';
  if (sameAppState(local.state, cloud.state)) return 'cloud';

  const baseline = updatedAtTime(lastSyncedAt ?? null);
  if (Number.isFinite(baseline)) {
    const localUnchanged = updatedAtTime(local.updated_at) === baseline;
    const cloudUnchanged = updatedAtTime(cloud.updated_at) === baseline;
    if (localUnchanged && !cloudUnchanged) return 'cloud';
    if (cloudUnchanged && !localUnchanged) return 'local';
    return 'review';
  }

  if (!Object.keys(local.state).length) return 'cloud';
  if (!Object.keys(cloud.state).length) return 'local';
  return 'review';
}
