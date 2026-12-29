import { useEffect, useMemo, useRef, useState } from 'react';
import { readStoredValue, writeStoredValue } from '@/lib/storage';
import type { CalendarEvent } from '@/types';
import { cleanAutomaticStudyBlocks, dateKey, initialStudyState, minutes, planWeek, studyStorageKey } from './studyPlan';
import type { StudySettings, StudyTimer } from './studyPlan';

export const freeStudyLabel = 'Sesión libre';

export function secondsLeft(timer: StudyTimer, now: number) {
  return timer.deadline === null ? timer.remaining : Math.max(0, Math.ceil((timer.deadline - now) / 1000));
}

function newTimer(phase: 'focus' | 'break', label: string, duration: number): StudyTimer {
  return {
    id: crypto.randomUUID(), phase, label, duration, remaining: duration, deadline: null, startedAt: null,
  };
}

export function useStudy(events: CalendarEvent[]) {
  const [state, setState] = useState(() => {
    const saved = cleanAutomaticStudyBlocks(readStoredValue(studyStorageKey, initialStudyState));
    if (saved.timer?.label === 'Estudio · Prueba M1' && !events.some(({ title }) => title === 'Prueba M1')) {
      return { ...saved, timer: { ...saved.timer, label: freeStudyLabel } };
    }
    return saved;
  });
  const [timerOpen, setTimerOpen] = useState(false);
  const [now, setNow] = useState(Date.now);
  const [notice, setNotice] = useState('');
  const audio = useRef<AudioContext | null>(null);
  const lastReminder = useRef('');
  const timer = state.timer;
  const today = dateKey(new Date(now));
  const { reminders, volume } = state.settings;
  const currentPlan = useMemo(
    () => planWeek(new Date(today + 'T12:00:00'), state),
    [today, state],
  );

  useEffect(() => { writeStoredValue(studyStorageKey, state); }, [state]);
  useEffect(() => () => { void audio.current?.close().catch(() => {}); }, []);
  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), timer?.deadline != null ? 1000 : 15000);
    const refresh = () => setNow(Date.now());
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [timer?.deadline]);

  function unlockAudio() {
    if (typeof AudioContext === 'undefined') return;
    const context = audio.current ??= new AudioContext();
    if (context.state === 'suspended') void context.resume().catch(() => {});
  }

  useEffect(() => {
    if (!reminders) return;
    window.addEventListener('pointerdown', unlockAudio, { once: true });
    window.addEventListener('keydown', unlockAudio, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
    };
  }, [reminders]);

  function playTone(level: number) {
    const context = audio.current;
    if (!context || context.state !== 'running' || level <= 0) return;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const at = context.currentTime;
    oscillator.frequency.value = 660;
    gain.gain.setValueAtTime(0.001, at);
    gain.gain.linearRampToValueAtTime(level / 850, at + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, at + 0.35);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(at);
    oscillator.stop(at + 0.36);
  }

  const current = new Date(now);
  const currentMinute = current.getHours() * 60 + current.getMinutes();
  const due = currentPlan.find((block) => block.date === today && minutes(block.start) === currentMinute);

  useEffect(() => {
    if (!reminders || !due || lastReminder.current === due.id) return;
    lastReminder.current = due.id;
    setNotice('Es hora de tu bloque de estudio de las ' + due.start + '.');
    playTone(volume);
  }, [due, reminders, volume]);

  useEffect(() => {
    if (!timer?.deadline || timer.deadline > now) return;
    setState((current) => current.timer?.id === timer.id ? {
      ...current,
      timer: timer.phase === 'focus'
        ? { ...timer, phase: 'confirm', deadline: null, remaining: 0 }
        : newTimer('focus', freeStudyLabel, 25 * 60),
    } : current);
    setNotice(timer.phase === 'focus' ? 'Terminó el bloque de estudio. Confirma si estudiaste.' : 'Terminó el descanso.');
    setTimerOpen(true);
    if (reminders) playTone(volume);
  }, [timer, now, reminders, volume]);

  function updateSettings(settings: Partial<StudySettings>) {
    if (settings.reminders) unlockAudio();
    setState((current) => ({ ...current, settings: { ...current.settings, ...settings } }));
  }

  function testTone() {
    unlockAudio();
    const context = audio.current;
    if (!context) { setNotice('Este navegador no admite la prueba de tono.'); return; }
    void context.resume().then(() => {
      playTone(volume);
      setNotice(volume ? 'Tono de prueba.' : 'El volumen está en cero.');
    }).catch(() => setNotice('El navegador bloqueó la reproducción del tono.'));
  }

  function openTimer(label?: string, duration?: number) {
    unlockAudio();
    setState((current) => {
      if (current.timer && (current.timer.phase === 'confirm' || current.timer.startedAt !== null)) return current;
      return { ...current, timer: newTimer('focus', label ?? freeStudyLabel, (duration ?? 25) * 60) };
    });
    setTimerOpen(true);
  }

  function changeTimerTopic(label: string) {
    setState((current) => current.timer?.phase === 'focus' && current.timer.startedAt === null
      ? { ...current, timer: { ...current.timer, label } } : current);
  }

  function toggleTimer() {
    unlockAudio();
    const time = Date.now();
    setNow(time);
    setState((current) => {
      const active = current.timer;
      if (!active || active.phase === 'confirm') return current;
      if (active.deadline !== null && active.deadline <= time) return current;
      return { ...current, timer: active.deadline === null
        ? { ...active, startedAt: active.startedAt ?? time, deadline: time + active.remaining * 1000 }
        : { ...active, remaining: secondsLeft(active, time), deadline: null } };
    });
  }

  function finishFocus() {
    setState((current) => {
      const active = current.timer;
      if (!active || active.phase !== 'focus') return current;
      const remaining = secondsLeft(active, Date.now());
      return { ...current, timer: active.startedAt !== null && active.duration > remaining
        ? { ...active, phase: 'confirm', remaining, deadline: null }
        : newTimer('break', 'Descanso', 5 * 60) };
    });
  }

  function confirmSession(studied: boolean) {
    const time = Date.now();
    setNow(time);
    setState((current) => {
      const active = current.timer;
      if (!active || active.phase !== 'confirm') return current;
      const session = { id: active.id, startedAt: active.startedAt ?? time, minutes: Math.ceil((active.duration - active.remaining) / 60) };
      return {
        ...current,
        sessions: studied && session.minutes > 0 && !current.sessions.some(({ id }) => id === session.id)
          ? [...current.sessions, session] : current.sessions,
        timer: newTimer('break', 'Descanso', 5 * 60),
      };
    });
    if (studied) setNotice('Sesión registrada en tu progreso.');
  }

  function returnToFocus() {
    setState((current) => ({ ...current, timer: newTimer('focus', freeStudyLabel, 25 * 60) }));
  }

  return {
    state, setState, timerOpen, setTimerOpen, now, today, currentPlan, notice, setNotice, updateSettings, testTone,
    openTimer, changeTimerTopic, toggleTimer, finishFocus, confirmSession, returnToFocus,
  };
}

export type StudyController = ReturnType<typeof useStudy>;
