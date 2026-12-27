import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/context/useAuth';
import { syncStudyProfile } from '@/lib/profiles';
import { appStorageChange, readStoredValue } from '@/lib/storage';
import { dateKey, initialStudyState, studyProgress, studyStorageKey } from './studyPlan';
import type { StudyState } from './studyPlan';

export function useStudyProfileSync() {
  const { user } = useAuth();
  const [now, setNow] = useState(Date.now);
  const pendingSync = useRef<Promise<void>>(Promise.resolve());
  const today = dateKey(new Date(now));

  useEffect(() => {
    const refreshDate = () => setNow(Date.now());
    const interval = window.setInterval(refreshDate, 60_000);
    document.addEventListener('visibilitychange', refreshDate);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', refreshDate);
    };
  }, []);

  useEffect(() => {
    if (!user) return;
    let active = true;
    let latestSessions = '';
    let lastSyncedSessions = '';

    const syncActivity = () => {
      const state = readStoredValue<StudyState>(studyStorageKey, initialStudyState);
      const serializedSessions = JSON.stringify(state.sessions);
      if (serializedSessions === latestSessions) return;
      latestSessions = serializedSessions;
      const progress = studyProgress(state.sessions, new Date(today + 'T12:00:00'), 0);
      pendingSync.current = pendingSync.current.then(async () => {
        if (!active) return;
        await syncStudyProfile(user, {
          current_streak: progress.streak,
          best_streak: progress.best,
          weekly_study_minutes: progress.weeklyMinutes,
          last_active_date: progress.lastActiveDate,
        });
        lastSyncedSessions = serializedSessions;
      }).catch((error: unknown) => {
        if (active) console.error('Supabase study profile sync', error);
        if (latestSessions === serializedSessions) latestSessions = lastSyncedSessions;
      });
    };

    const onStorageChange = (event: Event) => {
      if (event instanceof CustomEvent && event.detail?.key === studyStorageKey) syncActivity();
    };
    syncActivity();
    window.addEventListener(appStorageChange, onStorageChange);
    return () => {
      active = false;
      window.removeEventListener(appStorageChange, onStorageChange);
    };
  }, [user, today]);
}
