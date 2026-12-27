import { Check, Copy, Flame, Pencil, Plus, Trash2, Trophy, Users } from 'lucide-react';
import { useId, useState } from 'react';
import type { FormEvent } from 'react';
import { useAuth } from '@/context/useAuth';
import { minutes, studyProgress, weekdays } from './studyPlan';
import type { FixedBlock, PlannedEvent, StudyTask } from './studyPlan';
import type { StudyController } from './useStudy';
import { useFriends } from './useFriends';

const dateFormatter = new Intl.DateTimeFormat('es-CL', { day: 'numeric', month: 'short' });

function formatMinutes(total: number) {
  if (total < 60) return total + ' min';
  const rest = total % 60;
  return Math.floor(total / 60) + ' h' + (rest ? ' ' + rest + ' min' : '');
}

const formatDays = (days: number) => days === 1 ? '1 día' : days + ' días';

export function StudyPriorities({ study }: { study: StudyController }) {
  const { settings, fixedBlocks } = study.state;
  const [range, setRange] = useState({ start: settings.start, end: settings.end });
  const [priorityDraft, setPriorityDraft] = useState(settings.priorities);
  const [saved, setSaved] = useState('');
  const [block, setBlock] = useState<FixedBlock | null>(null);
  const [blockError, setBlockError] = useState('');
  const rangeNotice = useId();

  function savePreferences(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (range.end <= range.start) {
      setSaved('La hora de fin debe ser posterior a la de inicio.');
      return;
    }
    study.updateSettings({ ...range, priorities: priorityDraft.trim() });
    setSaved('Preferencias guardadas.');
  }

  function saveBlock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!block) return;
    if (!block.title.trim() || block.start >= block.end) {
      setBlockError('Ingresa un nombre y una hora de fin posterior a la de inicio.');
      return;
    }
    const entry = { ...block, title: block.title.trim() };
    study.setState((current) => ({
      ...current,
      fixedBlocks: current.fixedBlocks.some((item) => item.id === entry.id)
        ? current.fixedBlocks.map((item) => item.id === entry.id ? entry : item)
        : [...current.fixedBlocks, entry],
    }));
    setBlock(null);
  }

  return (
    <div className="study-workspace study-panels">
      <form className="study-card" onSubmit={savePreferences}>
        <h2>Prioridades de estudio</h2>
        <label>Temas prioritarios
          <input value={priorityDraft} onChange={(event) => { setPriorityDraft(event.target.value); setSaved(''); }} placeholder="Ej. Cálculo, Física" />
        </label>
        <small>Sepáralos con comas. Las tareas pendientes se programan primero según su fecha límite.</small>
        <div className="study-form-row">
          <label>Estudiar desde<input type="time" required value={range.start} onChange={(event) => { setRange({ ...range, start: event.target.value }); setSaved(''); }} /></label>
          <label>Estudiar hasta<input type="time" required value={range.end} onChange={(event) => { setRange({ ...range, end: event.target.value }); setSaved(''); }} /></label>
        </div>
        <div className="study-actions">
          <button type="submit" className="primary-button" aria-describedby={saved ? rangeNotice : undefined}>Guardar preferencias</button>
          {saved && <small id={rangeNotice} role="status">{saved}</small>}
        </div>
        <fieldset className="study-free-days">
          <legend>Días libres de estudio</legend>
          <div>
            {weekdays.map((day, index) => <button type="button" className="ghost-button" key={day} aria-pressed={settings.freeDays.includes(index)}
              onClick={() => study.updateSettings({ freeDays: settings.freeDays.includes(index) ? settings.freeDays.filter((entry) => entry !== index) : [...settings.freeDays, index] })}>{day}</button>)}
          </div>
        </fieldset>
      </form>
      <section className="study-card">
        <div className="study-panel-heading">
          <h2>Bloques fijos</h2>
          {!block && <button type="button" className="ghost-button" onClick={() => {
            setBlockError('');
            setBlock({ id: crypto.randomUUID(), title: '', weekday: 0, start: '17:00', end: '18:00' });
          }}><Plus size={15} /> Bloque fijo</button>}
        </div>
        <small>Se repiten cada semana y reservan ese tiempo en el calendario.</small>
        {block && <form className="study-edit-form" onSubmit={saveBlock}>
          <label>Nombre del bloque<input required value={block.title} onChange={(event) => setBlock({ ...block, title: event.target.value })} placeholder="Ej. Entrenamiento" /></label>
          <div className="study-form-row">
            <label>Día<select value={block.weekday} onChange={(event) => setBlock({ ...block, weekday: Number(event.target.value) })}>
              {weekdays.map((day, index) => <option key={day} value={index}>{day}</option>)}
            </select></label>
            <label>Inicio<input type="time" required value={block.start} onChange={(event) => setBlock({ ...block, start: event.target.value })} /></label>
            <label>Fin<input type="time" required value={block.end} onChange={(event) => setBlock({ ...block, end: event.target.value })} /></label>
          </div>
          {blockError && <p role="alert">{blockError}</p>}
          <div className="study-actions">
            <button type="submit" className="primary-button">Guardar bloque</button>
            <button type="button" className="ghost-button" onClick={() => setBlock(null)}>Cancelar</button>
          </div>
        </form>}
        {!fixedBlocks.length && !block && <p className="study-empty">Aún no hay bloques fijos.</p>}
        <ul className="study-items">
          {[...fixedBlocks].sort((a, b) => a.weekday - b.weekday || a.start.localeCompare(b.start)).map((item) => <li key={item.id}>
            <div><strong>{item.title}</strong><small>{weekdays[item.weekday]} · {item.start}–{item.end}</small></div>
            <button className="icon-button" type="button" aria-label={'Editar ' + item.title} onClick={() => { setBlock(item); setBlockError(''); }}><Pencil size={15} /></button>
            <button className="icon-button" type="button" aria-label={'Eliminar ' + item.title} onClick={() => {
              if (block?.id === item.id) setBlock(null);
              study.setState((current) => ({ ...current, fixedBlocks: current.fixedBlocks.filter(({ id }) => id !== item.id) }));
            }}><Trash2 size={15} /></button>
          </li>)}
        </ul>
      </section>
    </div>
  );
}

export function StudyTasks({ study }: { study: StudyController }) {
  const [task, setTask] = useState<StudyTask | null>(null);
  const { tasks } = study.state;

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!task?.title.trim() || !Number.isSafeInteger(task.minutes) || task.minutes < 1 || !task.due) return;
    const entry = { ...task, title: task.title.trim() };
    study.setState((current) => ({
      ...current, tasks: current.tasks.some(({ id }) => id === entry.id)
        ? current.tasks.map((item) => item.id === entry.id ? { ...entry, done: item.done } : item)
        : [...current.tasks, entry],
    }));
    setTask(null);
  }

  return (
    <div className="study-workspace">
      <section className="study-card">
        <div className="study-panel-heading">
          <h2>Tareas</h2>
          {!task && <button className="primary-button" type="button" onClick={() => setTask({
            id: crypto.randomUUID(), title: '', minutes: 25, due: study.today, done: false,
          })}><Plus size={15} /> Nueva tarea</button>}
        </div>
        {task && <form className="study-edit-form" onSubmit={save}>
          <div className="study-form-row study-task-form">
            <label>Tarea<input required value={task.title} onChange={(event) => setTask({ ...task, title: event.target.value })} placeholder="Ej. Resolver guía de Física" /></label>
            <label>Duración (min)<input type="number" required min="1" max={Number.MAX_SAFE_INTEGER} value={task.minutes || ''} onChange={(event) => setTask({ ...task, minutes: Number(event.target.value) })} /></label>
            <label>Fecha límite<input type="date" required value={task.due} onChange={(event) => setTask({ ...task, due: event.target.value })} /></label>
          </div>
          <div className="study-actions">
            <button type="submit" className="primary-button">Guardar tarea</button>
            <button type="button" className="ghost-button" onClick={() => setTask(null)}>Cancelar</button>
          </div>
        </form>}
        {!tasks.length && !task && <p className="study-empty">Aún no hay tareas.</p>}
        <ul className="study-items">
          {[...tasks].sort((a, b) => Number(a.done) - Number(b.done) || a.due.localeCompare(b.due)).map((item) => <li key={item.id}>
            <input type="checkbox" aria-label={'Marcar ' + item.title + ' como completada'} checked={item.done} onChange={() => {
              study.setState((current) => ({ ...current, tasks: current.tasks.map((entry) => entry.id === item.id ? { ...entry, done: !entry.done } : entry) }));
            }} />
            <div><strong className={item.done ? 'study-task-done' : undefined}>{item.title}</strong><small>
              {item.minutes} min · {dateFormatter.format(new Date(item.due + 'T12:00:00'))}
              {!item.done && item.due < study.today && <span className="study-overdue"> · Vencida</span>}
            </small></div>
            <button className="icon-button" type="button" aria-label={'Editar ' + item.title} onClick={() => setTask(item)}><Pencil size={15} /></button>
            <button className="icon-button" type="button" aria-label={'Eliminar ' + item.title} onClick={() => {
              if (task?.id === item.id) setTask(null);
              study.setState((current) => ({ ...current, tasks: current.tasks.filter(({ id }) => id !== item.id) }));
            }}><Trash2 size={15} /></button>
          </li>)}
        </ul>
      </section>
    </div>
  );
}

export function StudyProgress({ study, plan }: { study: StudyController; plan: PlannedEvent[] }) {
  const { sessions } = study.state;
  const plannedMinutes = plan.filter(({ date }) => date <= study.today).reduce((total, block) => total + minutes(block.end) - minutes(block.start), 0);
  const result = studyProgress(sessions, new Date(study.now), plannedMinutes);
  const achievements = [
    { label: 'Primer bloque', goal: 'Confirma una sesión', earned: sessions.length > 0 },
    { label: 'Tres días seguidos', goal: 'Llega a una racha de 3 días', earned: result.best >= 3 },
    { label: 'Cinco horas', goal: 'Acumula 5 horas de estudio', earned: sessions.reduce((sum, session) => sum + session.minutes, 0) >= 300 },
  ];
  const metrics = [
    { label: 'Racha actual', value: formatDays(result.streak) },
    { label: 'Mejor racha', value: formatDays(result.best) },
    { label: 'Estudiado esta semana', value: formatMinutes(result.weeklyMinutes) },
    { label: 'Cumplimiento', value: result.compliance === null ? '—' : result.compliance + ' %', hint: 'Minutos registrados frente al plan hasta hoy' },
    { label: 'Tu mejor hora para estudiar', value: result.bestHour ?? '—', hint: 'Hora con más minutos registrados' },
  ];
  return (
    <div className="study-workspace study-progress">
      <section className="study-metrics" aria-label="Progreso de estudio">
        {metrics.map((item) => <div className="study-card study-metric" key={item.label}>
          <span>{item.label}</span><strong>{item.value}</strong>{item.hint && <small>{item.hint}</small>}
        </div>)}
      </section>
      <section className="study-card">
        <div className="study-panel-heading"><h2><Trophy size={17} aria-hidden="true" /> Logros desbloqueables</h2></div>
        <ul className="study-items">
          {achievements.map(({ label, goal, earned }) => <li key={label}>
            {earned ? <Check size={16} aria-hidden="true" /> : <Flame size={16} aria-hidden="true" />}
            <div><strong>{label}</strong><small>{earned ? 'Desbloqueado' : goal}</small></div>
          </li>)}
        </ul>
      </section>
    </div>
  );
}

function formatStudyHours(totalMinutes: number) {
  return (totalMinutes / 60).toLocaleString('es-CL', { maximumFractionDigits: 1 }) + ' h';
}

function profileInitial(name: string | null) {
  return name?.trim().charAt(0).toLocaleUpperCase('es-CL') || '?';
}

export function StudyFriends() {
  const { user } = useAuth();
  const social = useFriends(user);
  const [friendCodeDraft, setFriendCodeDraft] = useState('');
  const [copyError, setCopyError] = useState('');
  const [copied, setCopied] = useState(false);

  if (!user) {
    return (
      <section className="study-workspace study-card study-friends">
        <div className="study-panel-heading"><h2><Users size={17} aria-hidden="true" /> Amigos</h2></div>
        <p>Inicia sesión con Google para agregar amigos y compartir tu racha.</p>
      </section>
    );
  }

  async function copyFriendCode() {
    if (!social.friendCode) return;
    setCopyError('');
    try {
      await navigator.clipboard.writeText(social.friendCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopyError('No se pudo copiar el código. Selecciónalo y cópialo manualmente.');
    }
  }

  return (
    <div className="study-workspace study-friends">
      <section className="study-card">
        <div className="study-panel-heading"><h2><Users size={17} aria-hidden="true" /> Tu código de amigo</h2></div>
        <p className="study-quiet">Compártelo para que otras personas puedan enviarte una solicitud.</p>
        <div className="study-friend-code">
          <strong>{social.loading ? 'Cargando…' : social.friendCode || 'No disponible'}</strong>
          <button type="button" className="ghost-button" disabled={!social.friendCode || social.working}
            onClick={() => void copyFriendCode()}><Copy size={14} aria-hidden="true" /> {copied ? 'Copiado' : 'Copiar código'}</button>
        </div>
        {copyError && <p className="study-error" role="alert">{copyError}</p>}
        <form className="study-add-friend" onSubmit={(event) => {
          event.preventDefault();
          void social.addFriend(friendCodeDraft).then((added) => {
            if (added) setFriendCodeDraft('');
          });
        }}>
          <label htmlFor="study-friend-code">Agregar amigo por código</label>
          <div>
            <input id="study-friend-code" autoComplete="off" value={friendCodeDraft}
              onChange={(event) => setFriendCodeDraft(event.target.value)} placeholder="Ej. A1B2C3D4EF56" />
            <button type="submit" className="primary-button" disabled={social.working || social.loading}>Enviar solicitud</button>
          </div>
        </form>
      </section>

      {social.error && <p className="study-error" role="alert">{social.error}</p>}
      {social.notice && <p className="study-notice" role="status">{social.notice}</p>}

      <section className="study-card">
        <div className="study-panel-heading"><h2>Solicitudes recibidas</h2></div>
        {social.loading ? <p className="study-empty" role="status">Cargando solicitudes…</p>
          : !social.requests.length ? <p className="study-empty">No tienes solicitudes pendientes.</p>
            : <ul className="study-items">
              {social.requests.map(({ id, profile }) => {
                const name = profile.display_name || 'Estudiante';
                return <li key={id}>
                  {profile.avatar_url
                    ? <img className="study-friend-avatar" src={profile.avatar_url} alt="" referrerPolicy="no-referrer" />
                    : <span className="study-friend-avatar study-friend-avatar-fallback" aria-hidden="true">{profileInitial(profile.display_name)}</span>}
                  <div><strong>{name}</strong><small>Quiere agregarte como amigo</small></div>
                  <button type="button" className="primary-button" disabled={social.working}
                    onClick={() => void social.respondToRequest(id, true)}>Aceptar</button>
                  <button type="button" className="ghost-button" disabled={social.working}
                    onClick={() => void social.respondToRequest(id, false)}>Rechazar</button>
                </li>;
              })}
            </ul>}
      </section>

      <section className="study-card">
        <div className="study-panel-heading"><h2>Ranking semanal</h2></div>
        <p className="study-quiet">Se comparte tu nombre, avatar, racha actual, mejor racha y tiempo estudiado esta semana.</p>
        {social.loading ? <p className="study-empty" role="status">Cargando amigos…</p>
          : !social.friends.length ? <p className="study-empty">Cuando aceptes una solicitud, tus amigos aparecerán aquí.</p>
            : <ol className="study-items study-friend-ranking">
              {social.friends.map((friend, index) => {
                const name = friend.display_name || 'Estudiante';
                return <li key={friend.id}>
                  <span className="study-friend-rank">{index + 1}</span>
                  {friend.avatar_url
                    ? <img className="study-friend-avatar" src={friend.avatar_url} alt="" referrerPolicy="no-referrer" />
                    : <span className="study-friend-avatar study-friend-avatar-fallback" aria-hidden="true">{profileInitial(friend.display_name)}</span>}
                  <div className="study-friend-details">
                    <strong>{name}</strong>
                    <small><Flame size={12} aria-hidden="true" /> {formatDays(friend.current_streak)} actual · {formatDays(friend.best_streak)} mejor</small>
                  </div>
                  <strong className="study-friend-hours">{formatStudyHours(friend.weekly_study_minutes)}<small>esta semana</small></strong>
                </li>;
              })}
            </ol>}
      </section>
    </div>
  );
}
