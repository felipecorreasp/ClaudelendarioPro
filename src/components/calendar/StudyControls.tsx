import { Bell, Clock3, Play, Volume2, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { CalendarEvent } from '@/types';
import { dailyMinutes, daysUntil, minutes, studyPriorities, upcomingAssessments } from './studyPlan';
import type { Intensity, PlannedEvent } from './studyPlan';
import { freeStudyLabel, secondsLeft } from './useStudy';
import type { StudyController } from './useStudy';

export type CalendarTab = 'agenda' | 'priorities' | 'tasks';
const tabs: { key: CalendarTab; label: string }[] = [
  { key: 'agenda', label: 'Hoy / Semana' },
  { key: 'priorities', label: 'Prioridades y bloques fijos' },
  { key: 'tasks', label: 'Tareas' },
];
const intensities: Intensity[] = ['Tranquilo', 'Normal', 'Intenso'];

export function StudyToolbar({ study, tab, onTab }: {
  study: StudyController; tab: CalendarTab; onTab: (tab: CalendarTab) => void;
}) {
  const { settings, timer } = study.state;
  const priorityCount = studyPriorities(settings.priorities).length;
  return (
    <div className="study-workspace">
      <div className="study-top">
        <label className="study-intensity">Intensidad
          <select value={settings.intensity} onChange={(event) => study.updateSettings({ intensity: event.target.value as Intensity })}>
            {intensities.map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
        <span className="study-quiet">{dailyMinutes[settings.intensity]} min al día</span>
        <button type="button" className="primary-button" onClick={() => study.openTimer()}>
          <Play size={15} aria-hidden="true" /> {timer?.phase === 'confirm' ? 'Confirmar sesión' : timer?.startedAt != null ? 'Ver temporizador' : 'Estudiar ahora'}
        </button>
        <details className="study-reminders">
          <summary><Bell size={15} aria-hidden="true" /> Avisos <span>{settings.reminders ? 'Activos' : 'En pausa'}</span></summary>
          <div className="study-reminder-popover">
            <label className="study-check">
              <input type="checkbox" checked={settings.reminders} onChange={(event) => study.updateSettings({ reminders: event.target.checked })} />
              Recordatorios de estudio
            </label>
            <label className="study-volume">Volumen <output>{settings.volume} %</output>
              <input type="range" min="0" max="100" value={settings.volume} onChange={(event) => study.updateSettings({ volume: Number(event.target.value) })} />
            </label>
            <button className="ghost-button" type="button" onClick={study.testTone}><Volume2 size={15} aria-hidden="true" /> Probar tono</button>
            <small>Los avisos funcionan mientras Calendario está abierto.</small>
          </div>
        </details>
      </div>
      {study.notice && <div className="study-notice">
        <span role="status">{study.notice}</span>
        <button className="icon-button" type="button" aria-label="Cerrar aviso" onClick={() => study.setNotice('')}><X size={15} /></button>
      </div>}
      <nav className="study-tabs" aria-label="Secciones de Calendario">
        {tabs.map(({ key, label }) => <button type="button" key={key} aria-pressed={tab === key} onClick={() => onTab(key)}>
          {key === 'priorities' && priorityCount ? label + ' (' + priorityCount + ')' : label}
        </button>)}
      </nav>
    </div>
  );
}

export function StudyOverview({ study, plan, events, onSelect }: {
  study: StudyController; plan: PlannedEvent[]; events: CalendarEvent[]; onSelect: (event: CalendarEvent) => void;
}) {
  const tired = study.state.tiredDays.includes(study.today);
  const todayMinutes = plan.filter((block) => block.date === study.today)
    .reduce((total, block) => total + minutes(block.end) - minutes(block.start), 0);
  const assessments = upcomingAssessments(events, study.today).slice(0, 3);
  return (
    <div className="study-overview study-workspace">
      <div className="study-overview-today">
        <div><Clock3 size={16} aria-hidden="true" /><strong>{todayMinutes ? todayMinutes + ' min de estudio hoy' : 'Sin bloques de estudio hoy'}</strong></div>
        <button className="ghost-button" type="button" aria-pressed={tired} onClick={() => {
          study.setState((current) => ({
            ...current, tiredDays: tired ? current.tiredDays.filter((day) => day !== study.today) : [...current.tiredDays, study.today],
          }));
        }}>{tired ? 'Restaurar carga de hoy' : 'Hoy estoy cansado/a'}</button>
      </div>
      {assessments.length > 0 && <div className="study-assessments" aria-label="Próximas evaluaciones">
        {assessments.map((event) => {
          const days = daysUntil(study.today, event.date);
          return <button className="study-assessment" type="button" key={event.id} onClick={() => onSelect(event)}>
            <strong>{event.title}</strong>
            <span>{days === 0 ? 'Hoy' : days === 1 ? 'Mañana' : days + ' días para la evaluación'}</span>
          </button>;
        })}
      </div>}
    </div>
  );
}

export function StudyTimerDialog({ study, topics = [] }: { study: StudyController; topics?: string[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = dialog.current;
    node?.showModal();
    return () => node?.close();
  }, []);

  const timer = study.state.timer;
  if (!timer) return null;
  const remaining = secondsLeft(timer, study.now);
  const display = [Math.floor(remaining / 60), remaining % 60].map((part) => String(part).padStart(2, '0')).join(':');
  const close = () => study.setTimerOpen(false);
  const isBreak = timer.phase === 'break';

  return (
    <dialog ref={dialog} className="study-dialog study-workspace" aria-labelledby="study-timer-title"
      onCancel={(event) => { event.preventDefault(); close(); }}>
      <div className="study-panel-heading">
        <h2 id="study-timer-title">{timer.phase === 'confirm' ? '¿Estudiaste?' : timer.label}</h2>
        <button className="icon-button" type="button" aria-label="Cerrar temporizador" onClick={close}><X size={17} /></button>
      </div>
      {timer.phase === 'confirm' ? <>
        <p>Registra {Math.ceil((timer.duration - timer.remaining) / 60)} min en tu progreso.</p>
        <div className="study-actions">
          <button type="button" className="primary-button" onClick={() => study.confirmSession(true)}>Sí, registrar</button>
          <button type="button" className="ghost-button" onClick={() => study.confirmSession(false)}>No, omitir</button>
        </div>
      </> : <>
        {!isBreak && timer.startedAt === null && <label>¿Qué vas a estudiar?
          <select value={timer.label} onChange={(event) => study.changeTimerTopic(event.target.value)}>
            {[...new Set([freeStudyLabel, ...topics, timer.label])].map((topic) => <option key={topic}>{topic}</option>)}
          </select>
        </label>}
        <div className="study-countdown" role="timer" aria-label={isBreak ? 'Temporizador de descanso' : 'Temporizador de estudio'}>{display}</div>
        <div className="study-actions">
          <button type="button" className="primary-button" onClick={study.toggleTimer}>
            {timer.deadline !== null ? 'Pausar' : timer.startedAt === null ? isBreak ? 'Iniciar descanso' : 'Iniciar estudio' : 'Reanudar'}
          </button>
          {isBreak
            ? <button type="button" className="ghost-button" onClick={study.returnToFocus}>Volver a estudiar</button>
            : <button type="button" className="ghost-button" onClick={study.finishFocus}>Tomar descanso</button>}
        </div>
        {timer.deadline !== null && <small>Puedes cerrar esta ventana y el temporizador seguirá avanzando.</small>}
      </>}
    </dialog>
  );
}
