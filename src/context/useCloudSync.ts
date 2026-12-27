import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import {
  appStorageChange, applyCloudSnapshot, getLocalSnapshot, isAppStorageKey, markAccountLinked,
  nextUpdatedAt, parseAppState, readSyncMetadata, sameAppState, selectLocalAccount, stampLocalSnapshot, updatedAtTime,
} from '@/lib/storage';
import type { AppSnapshot } from '@/lib/storage';

export type SyncStatus =
  | { kind: 'local' | 'saving' }
  | { kind: 'synced'; updatedAt: string }
  | { kind: 'error'; message: string };

type ConflictChoice = 'cloud' | 'local';
type CloudSnapshot = AppSnapshot & { updated_at: string };

interface SyncView {
  userId: string | null;
  status: SyncStatus;
  initializing: boolean;
  conflict: boolean;
  resolving: boolean;
}

const initialView = (userId: string | null): SyncView => ({
  userId, status: { kind: userId ? 'saving' : 'local' }, initializing: Boolean(userId), conflict: false, resolving: false,
});
const debounceMs = 1500;

function syncError(error: unknown) {
  if (typeof error === 'object' && error !== null && 'message' in error && typeof error.message === 'string') {
    const code = 'code' in error && typeof error.code === 'string' ? error.code : '';
    return code ? error.message + ' (código ' + code + ')' : error.message;
  }
  return String(error || 'No se pudo conectar con Supabase.');
}

export function useCloudSync(userId: string | null) {
  const [view, setView] = useState(() => initialView(userId));
  const [workspaceVersion, setWorkspaceVersion] = useState(0);
  const actions = useRef<{
    retry: () => void;
    flush: () => Promise<boolean>;
    resolve: (choice: ConflictChoice) => Promise<boolean>;
  }>();

  useEffect(() => {
    setView(initialView(userId));
    if (!supabase || !userId) return;
    const client = supabase;
    const accountId = userId;
    const abort = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let activeReconcile: Promise<boolean> | undefined;
    let conflict = false;
    let changed = false;
    let lastChange = 0;

    const publish = (patch: Partial<SyncView>) => {
      if (!abort.signal.aborted) setView((current) => current.userId === userId ? { ...current, ...patch } : current);
    };

    async function readCloud(): Promise<CloudSnapshot | null> {
      const { data, error } = await client.from('user_app_state')
        .select('state_json,updated_at').eq('user_id', accountId).abortSignal(abort.signal).maybeSingle();
      if (error) throw error;
      if (!data) return null;
      if (typeof data.updated_at !== 'string' || !Number.isFinite(updatedAtTime(data.updated_at))) {
        throw new Error('El respaldo en la nube tiene una fecha de actualización no válida.');
      }
      return { state: parseAppState(data.state_json), updated_at: data.updated_at };
    }

    async function saveCloud(snapshot: CloudSnapshot, previous: CloudSnapshot | null) {
      if (!previous) {
        const { error } = await client.from('user_app_state').insert({
          user_id: accountId, state_json: snapshot.state, updated_at: snapshot.updated_at,
        }).abortSignal(abort.signal);
        if (error?.code === '23505') return false;
        if (error) throw error;
        return true;
      }
      const { data, error } = await client.from('user_app_state')
        .update({ state_json: snapshot.state, updated_at: snapshot.updated_at })
        .eq('user_id', accountId).eq('updated_at', previous.updated_at)
        .select('user_id').abortSignal(abort.signal);
      if (error) throw error;
      return Boolean(data?.length);
    }

    function finish(snapshot: CloudSnapshot, fromCloud: boolean) {
      const local = getLocalSnapshot();
      if (fromCloud && !sameAppState(local.state, snapshot.state)) {
        applyCloudSnapshot(snapshot);
        setWorkspaceVersion((version) => version + 1);
      } else if (fromCloud || (local.updated_at === snapshot.updated_at && sameAppState(local.state, snapshot.state))) {
        stampLocalSnapshot(snapshot.updated_at);
      }
      markAccountLinked(accountId);
      conflict = false;
      const current = getLocalSnapshot();
      changed = current.updated_at !== new Date(snapshot.updated_at).toISOString() || !sameAppState(current.state, snapshot.state);
      publish({
        initializing: false, conflict: false, resolving: false,
        status: changed ? { kind: 'saving' } : { kind: 'synced', updatedAt: snapshot.updated_at },
      });
    }

    function schedule(delay: number) {
      clearTimeout(timer);
      timer = setTimeout(() => { timer = undefined; void reconcile(); }, delay);
    }

    async function runReconcile(choice?: ConflictChoice): Promise<boolean> {
      if (abort.signal.aborted || (conflict && !choice)) return false;
      clearTimeout(timer);
      timer = undefined;
      publish({ status: { kind: 'saving' }, resolving: Boolean(choice) });
      let succeeded = false;
      try {
        if (selectLocalAccount(accountId)) setWorkspaceVersion((version) => version + 1);
        for (let attempt = 0; attempt < 4; attempt++) {
          const cloud = await readCloud();
          if (abort.signal.aborted) return false;
          const local = getLocalSnapshot();
          const { linkedUsers, linking } = readSyncMetadata();
          const cloudHasData = cloud !== null && Object.keys(cloud.state).length > 0;
          if (!choice && linking && !linkedUsers.includes(accountId) && cloudHasData &&
              Object.keys(local.state).length > 0 && !sameAppState(local.state, cloud.state)) {
            conflict = true;
            publish({ initializing: false, conflict: true });
            return false;
          }

          if (!choice && cloud && updatedAtTime(cloud.updated_at) >= updatedAtTime(local.updated_at) &&
              (cloudHasData || local.updated_at !== null || Object.keys(local.state).length === 0)) {
            finish(cloud, true);
            succeeded = true;
            return true;
          }

          if (choice === 'cloud' && !cloud) throw new Error('El respaldo en la nube ya no está disponible.');
          const fromCloud = choice === 'cloud';
          const updated_at = choice || local.updated_at === null
            ? nextUpdatedAt(local.updated_at, cloud?.updated_at ?? null) : local.updated_at;
          const snapshot = { state: fromCloud ? cloud?.state ?? {} : local.state, updated_at };
          if (!fromCloud && updated_at !== local.updated_at) stampLocalSnapshot(updated_at);
          if (!await saveCloud(snapshot, cloud)) continue;
          if (abort.signal.aborted) return false;
          finish(snapshot, fromCloud);
          succeeded = true;
          return true;
        }
        throw new Error('El respaldo cambió en otro dispositivo. Reintenta la sincronización.');
      } catch (error) {
        publish({ initializing: false, resolving: false, status: { kind: 'error', message: syncError(error) } });
        return false;
      } finally {
        if (succeeded && !abort.signal.aborted) {
          if (changed) schedule(Math.max(0, lastChange + debounceMs - Date.now()));
          else clearTimeout(timer);
        }
      }
    }

    function reconcile(choice?: ConflictChoice): Promise<boolean> {
      if (activeReconcile) return activeReconcile;
      const pending = runReconcile(choice);
      activeReconcile = pending;
      const clearActive = () => {
        if (activeReconcile === pending) activeReconcile = undefined;
      };
      void pending.then(clearActive, clearActive);
      return pending;
    }

    async function flush(): Promise<boolean> {
      if (abort.signal.aborted) return false;
      clearTimeout(timer);
      timer = undefined;
      const pending = activeReconcile;
      if (pending) {
        await pending;
        if (abort.signal.aborted) return false;
        if (activeReconcile === pending) activeReconcile = undefined;
      }
      clearTimeout(timer);
      timer = undefined;
      return reconcile();
    }

    const change = () => {
      changed = true;
      lastChange = Date.now();
      if (conflict) return;
      publish({ status: { kind: 'saving' } });
      schedule(debounceMs);
    };
    const onStorage = ({ key }: StorageEvent) => { if (isAppStorageKey(key)) change(); };
    const retry = () => { void reconcile(); };
    actions.current = { retry, flush, resolve: reconcile };
    window.addEventListener(appStorageChange, change);
    window.addEventListener('storage', onStorage);
    window.addEventListener('online', retry);
    void reconcile();
    return () => {
      abort.abort();
      actions.current = undefined;
      clearTimeout(timer);
      window.removeEventListener(appStorageChange, change);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('online', retry);
    };
  }, [userId]);

  return {
    ...(view.userId === userId ? view : initialView(userId)),
    workspaceVersion,
    retry: () => actions.current?.retry(),
    flush: () => actions.current?.flush() ?? Promise.resolve(false),
    resolve: async (choice: ConflictChoice) => { await actions.current?.resolve(choice); },
  };
}
