import { useEffect, useMemo, useRef, useState } from 'react';
import { readStoredValue, writeStoredValue } from '@/lib/storage';
import type { CalendarEvent } from '@/types';
import { dueStudyBlocks } from './calendarReminders';
import { cleanAutomaticStudyBlocks, dateKey, initialStudyState, planWeek, studyStorageKey } from './studyPlan';
import type { StudySettings } from './studyPlan';
import { confirmStudySession, expireStudyTimer, finishStudyFocus, freeStudyLabel, newStudyTimer, toggleStudyTimer } from './studyTimer';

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
  const previousReminderCheck = useRef(now - 60_000);
  const remindedBlocks = useRef(new Set<string>());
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

  useEffect(() => {
    const from = previousReminderCheck.current;
    previousReminderCheck.current = now;
    const due = dueStudyBlocks(state, from, now).filter(({ id, date, start }) => {
      const key = `${id}:${date}:${start}`;
      if (remindedBlocks.current.has(key)) return false;
      remindedBlocks.current.add(key);
      return true;
    });
    if (!due.length) return;
    setNotice(due.length === 1 ? 'Es hora de tu bloque de estudio de las ' + due[0].start + '.'
      : 'Bloques de estudio pendientes de las ' + [...new Set(due.map(({ start }) => start))].join(', ') + '.');
    playTone(volume);
  }, [now, state, volume]);

  useEffect(() => {
    if (!timer?.deadline || timer.deadline > now) return;
    setState((current) => current.timer?.id === timer.id ? {
      ...current,
      timer: expireStudyTimer(current.timer, now),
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
      return { ...current, timer: newStudyTimer('focus', label, duration === undefined ? undefined : duration * 60) };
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
      const timer = toggleStudyTimer(current.timer, time);
      return timer === current.timer ? current : { ...current, timer };
    });
  }

  function finishFocus() {
    const time = Date.now();
    setState((current) => {
      const timer = finishStudyFocus(current.timer, time);
      return timer === current.timer ? current : { ...current, timer };
    });
  }

  function confirmSession(studied: boolean) {
    const time = Date.now();
    setNow(time);
    setState((current) => confirmStudySession(current, studied, time));
    if (studied) setNotice('Sesión registrada en tu progreso.');
  }

  function returnToFocus() {
    setState((current) => ({ ...current, timer: newStudyTimer() }));
  }

  return {
    state, setState, timerOpen, setTimerOpen, now, today, currentPlan, notice, setNotice, updateSettings, testTone,
    openTimer, changeTimerTopic, toggleTimer, finishFocus, confirmSession, returnToFocus,
  };
}

export type StudyController = ReturnType<typeof useStudy>;
