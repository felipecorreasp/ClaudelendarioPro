import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import {
  appStorageChange, applyCloudSnapshot, claimLocalAccount, getLocalSnapshot, isAppStorageKey, markAccountLinked,
  nextUpdatedAt, parseAppState, readSyncMetadata, sameAppState, stampLocalSnapshot, updatedAtTime,
} from '@/lib/storage';
import type { AppSnapshot } from '@/lib/storage';
import { chooseSyncDirection, sameSnapshot } from './syncDecision';
import type { CloudSnapshot, SyncChoice } from './syncDecision';

export type SyncStatus =
  | { kind: 'local' | 'saving' }
  | { kind: 'synced'; updatedAt: string }
  | { kind: 'error'; message: string };

export interface SyncReview {
  kind: 'conflict' | 'manual';
  preferred?: SyncChoice;
  localUpdatedAt: string | null;
  cloudUpdatedAt: string | null;
  cloudHasData: boolean;
  version: number;
}

interface ReviewCopies { local: AppSnapshot; cloud: CloudSnapshot | null; view: SyncReview }
type SyncOperation = { type: 'review' | 'confirm'; choice: SyncChoice };

interface SyncView {
  userId: string | null;
  status: SyncStatus;
  initializing: boolean;
  review: SyncReview | null;
  resolving: boolean;
}

const initialView = (userId: string | null): SyncView => ({
  userId, status: { kind: userId ? 'saving' : 'local' }, initializing: Boolean(userId), review: null, resolving: false,
});
const debounceMs = 1500;

function syncError(error: unknown) {
  if (typeof error === 'object' && error !== null && 'message' in error && typeof error.message === 'string') {
    const code = 'code' in error && typeof error.code === 'string' ? error.code : '';
    return code ? error.message + ' (código ' + code + ')' : error.message;
  }
  return String(error || 'No se pudo conectar con Supabase.');
}

export function useCloudSync(userId: string | null, generation: number) {
  const [view, setView] = useState(() => initialView(userId));
  const [workspaceVersion, setWorkspaceVersion] = useState(0);
  const actions = useRef<{
    retry: () => void;
    flush: () => Promise<boolean>;
    requestReview: (choice: SyncChoice) => void;
    cancelReview: () => void;
    resolve: (choice: SyncChoice) => Promise<boolean>;
    stop: () => Promise<void>;
  }>();

  useEffect(() => {
    setView(initialView(userId));
    if (!supabase || !userId) return;
    const client = supabase;
    const accountId = userId;
    const abort = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let activeReconcile: Promise<boolean> | undefined;
    let review: ReviewCopies | null = null;
    let reviewVersion = 0;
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
      if (abort.signal.aborted || readSyncMetadata().ownerId !== accountId) return false;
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

    function finish(snapshot: CloudSnapshot, fromCloud: boolean, previousLocal: AppSnapshot) {
      const local = getLocalSnapshot();
      if (fromCloud && !sameAppState(local.state, snapshot.state)) {
        applyCloudSnapshot(snapshot);
        setWorkspaceVersion((version) => version + 1);
      } else if (fromCloud || sameSnapshot(local, previousLocal)) {
        stampLocalSnapshot(snapshot.updated_at);
      }
      markAccountLinked(accountId, snapshot.updated_at);
      review = null;
      const current = getLocalSnapshot();
      changed = current.updated_at !== new Date(snapshot.updated_at).toISOString() || !sameAppState(current.state, snapshot.state);
      publish({
        initializing: false, review: null, resolving: false,
        status: changed ? { kind: 'saving' } : { kind: 'synced', updatedAt: snapshot.updated_at },
      });
    }

    function schedule(delay: number) {
      clearTimeout(timer);
      timer = setTimeout(() => { timer = undefined; void reconcile(); }, delay);
    }

    function showReview(local: AppSnapshot, cloud: CloudSnapshot | null, kind: SyncReview['kind'], preferred?: SyncChoice) {
      const view = {
        kind, preferred, localUpdatedAt: local.updated_at, cloudUpdatedAt: cloud?.updated_at ?? null,
        cloudHasData: Boolean(cloud && Object.keys(cloud.state).length),
        version: ++reviewVersion,
      };
      review = { local, cloud, view };
      publish({ initializing: false, review: view, resolving: false });
    }

    async function runReconcile(operation?: SyncOperation): Promise<boolean> {
      if (abort.signal.aborted || (review && operation?.type !== 'confirm') ||
          (operation?.type === 'confirm' && !review)) return false;
      clearTimeout(timer);
      timer = undefined;
      publish({ status: { kind: 'saving' }, resolving: operation?.type === 'confirm' });
      let succeeded = false;
      try {
        claimLocalAccount(accountId);
        for (let attempt = 0; attempt < 4; attempt++) {
          const cloud = await readCloud();
          if (abort.signal.aborted || readSyncMetadata().ownerId !== accountId) return false;
          const local = getLocalSnapshot();
          if (operation?.type === 'review') {
            showReview(local, cloud, 'manual', operation.choice);
            return false;
          }
          if (operation?.type === 'confirm' && review &&
              (!sameSnapshot(local, review.local) || !sameSnapshot(cloud, review.cloud))) {
            showReview(local, cloud, review.view.kind, operation.choice);
            publish({ status: { kind: 'error', message: 'Una copia cambió. Revisa las versiones y confirma nuevamente.' } });
            return false;
          }

          const direction = operation?.choice ?? chooseSyncDirection(local, cloud, readSyncMetadata().lastSyncedAt);
          if (direction === 'review') {
            showReview(local, cloud, 'conflict');
            return false;
          }
          if (direction === 'cloud') {
            if (!cloud) throw new Error('El respaldo en la nube ya no está disponible.');
            finish(cloud, true, local);
          } else {
            const snapshot = { state: local.state, updated_at: nextUpdatedAt(local.updated_at, cloud?.updated_at ?? null) };
            if (!await saveCloud(snapshot, cloud)) continue;
            if (abort.signal.aborted || readSyncMetadata().ownerId !== accountId) return false;
            finish(snapshot, false, local);
          }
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

    function reconcile(operation?: SyncOperation): Promise<boolean> {
      if (activeReconcile) return activeReconcile;
      const pending = runReconcile(operation);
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
      if (review) return;
      publish({ status: { kind: 'saving' } });
      schedule(debounceMs);
    };
    const onStorage = ({ key }: StorageEvent) => { if (isAppStorageKey(key)) change(); };
    const retry = () => { void reconcile(); };
    const requestReview = (choice: SyncChoice) => {
      const pending = activeReconcile;
      if (pending) void pending.then(() => reconcile({ type: 'review', choice }));
      else void reconcile({ type: 'review', choice });
    };
    const cancelReview = () => {
      if (review?.view.kind !== 'manual' || activeReconcile) return;
      review = null;
      publish({ review: null });
      void reconcile();
    };
    const stop = async () => {
      abort.abort();
      clearTimeout(timer);
      await activeReconcile;
    };
    actions.current = { retry, flush, requestReview, cancelReview, stop, resolve: (choice) => reconcile({ type: 'confirm', choice }) };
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
  }, [userId, generation]);

  return {
    ...(view.userId === userId ? view : initialView(userId)),
    workspaceVersion,
    retry: () => actions.current?.retry(),
    flush: () => actions.current?.flush() ?? Promise.resolve(false),
    stop: () => actions.current?.stop() ?? Promise.resolve(),
    requestReview: (choice: SyncChoice) => actions.current?.requestReview(choice),
    cancelReview: () => actions.current?.cancelReview(),
    resolve: async (choice: SyncChoice) => { await actions.current?.resolve(choice); },
  };
}
