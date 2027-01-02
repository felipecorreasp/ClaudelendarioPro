import type { StudyState, StudyTimer } from './studyPlan';

export const freeStudyLabel = 'Sesión libre';

export function newStudyTimer(phase: 'focus' | 'break' = 'focus', label = phase === 'focus' ? freeStudyLabel : 'Descanso',
  duration = (phase === 'focus' ? 25 : 5) * 60): StudyTimer {
  return { id: crypto.randomUUID(), phase, label, duration, remaining: duration, deadline: null, startedAt: null };
}

const remainingTime = (timer: StudyTimer, now: number) => timer.deadline === null
  ? timer.remaining : Math.max(0, (timer.deadline - now) / 1000);

export function secondsLeft(timer: StudyTimer, now: number) {
  return Math.ceil(remainingTime(timer, now));
}

export function toggleStudyTimer(timer: StudyTimer | null, now: number) {
  if (!timer || timer.phase === 'confirm' || (timer.deadline !== null && timer.deadline <= now)) return timer;
  return timer.deadline === null
    ? { ...timer, startedAt: timer.startedAt ?? now, deadline: now + timer.remaining * 1000 }
    : { ...timer, remaining: remainingTime(timer, now), deadline: null };
}

export function expireStudyTimer(timer: StudyTimer, now: number): StudyTimer {
  if (timer.deadline === null || timer.deadline > now) return timer;
  return timer.phase === 'focus' ? { ...timer, phase: 'confirm', deadline: null, remaining: 0 } : newStudyTimer();
}

export function finishStudyFocus(timer: StudyTimer | null, now: number): StudyTimer | null {
  if (!timer || timer.phase !== 'focus') return timer;
  const remaining = remainingTime(timer, now);
  return timer.startedAt !== null && timer.duration > remaining
    ? { ...timer, phase: 'confirm', remaining, deadline: null } : newStudyTimer('break');
}

export function confirmStudySession(state: StudyState, studied: boolean, now: number): StudyState {
  const timer = state.timer;
  if (timer?.phase !== 'confirm') return state;
  const session = { id: timer.id, startedAt: timer.startedAt ?? now, minutes: Math.ceil((timer.duration - timer.remaining) / 60) };
  return {
    ...state,
    sessions: studied && session.minutes > 0 && !state.sessions.some(({ id }) => id === session.id)
      ? [...state.sessions, session] : state.sessions,
    timer: newStudyTimer('break'),
  };
}
