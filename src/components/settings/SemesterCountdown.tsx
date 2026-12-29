import { useEffect, useId, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import type { CalendarEvent } from '@/types';
import { localDate, readAcademicTerms, termCountdown, termError } from './academicTerms';
import type { AcademicTerm } from './academicTerms';

const dateFormat = new Intl.DateTimeFormat('es-CL', { dateStyle: 'medium', timeZone: 'UTC' });
const formatDate = (date: string) => dateFormat.format(new Date(date + 'T00:00:00Z'));
const daysLabel = (days: number) => `${days} ${days === 1 ? 'día' : 'días'}`;

export function SemesterCountdown({ events, onSave }: { events: CalendarEvent[]; onSave: (term: AcademicTerm) => void }) {
  const [today, setToday] = useState(() => localDate());
  const [draft, setDraft] = useState<AcademicTerm | null>(null);
  const [history, setHistory] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const datesId = useId();
  const historyId = useId();

  useEffect(() => {
    const midnight = new Date();
    midnight.setHours(24, 0, 0, 0);
    const timer = window.setTimeout(() => setToday(localDate()), midnight.getTime() - Date.now());
    return () => window.clearTimeout(timer);
  }, [today]);

  const terms = readAcademicTerms(events);
  const complete = terms.filter((term) => !termError(term));
  const active = complete.find(({ start, end }) => start <= today && today <= end);
  const future = complete.filter(({ start }) => start > today);
  const upcoming = future[future.length - 1];
  const past = complete.filter(({ end }) => end < today).sort((a, b) => b.end.localeCompare(a.end));
  const shown = active ?? upcoming;
  const countdown = shown && termCountdown(shown, today);

  function edit(term?: AcademicTerm) {
    setError('');
    setNotice('');
    setDraft(term ?? { code: `${today.slice(0, 4)}-${Number(today.slice(5, 7)) < 7 ? '1' : '2'}`, start: '', end: '' });
  }

  return <>
    <section className="year-card semester-countdown" aria-label="Tiempo restante del semestre">
      <div className="year-card-top"><span>Tiempo restante del semestre</span>
        <strong>{active && countdown ? daysLabel(countdown.remaining) : shown ? shown.code : 'Sin semestre en curso'}</strong>
      </div>
      {active && countdown ? <>
        <div className="year-progress" role="progressbar" aria-label="Porcentaje de días restantes" aria-valuenow={countdown.percent}>
          <span style={{ width: `${countdown.percent}%` }} />
        </div>
        <p>{active.code} · {countdown.percent} % restante · Último día de clases {formatDate(active.end)}.</p>
      </> : upcoming && countdown ? <p>Las clases empiezan en {daysLabel(countdown.startsIn)}, el {formatDate(upcoming.start)}.</p>
        : <p>{terms.length ? 'Revisa las fechas registradas o agrega el siguiente semestre.' : 'Agrega las fechas de inicio y fin de clases para calcular la cuenta regresiva.'}</p>}
      <div className="semester-countdown-actions">
        <button type="button" aria-expanded={Boolean(draft)} aria-controls={draft ? datesId : undefined}
          onClick={() => draft ? setDraft(null) : edit(shown ?? terms.find((term) => Boolean(termError(term))))}>
          Configurar fechas <ChevronRight size={14} />
        </button>
        <button type="button" aria-expanded={history} aria-controls={history ? historyId : undefined} onClick={() => setHistory(!history)}>
          Ver semestres anteriores <ChevronRight size={14} />
        </button>
      </div>
      {notice && <p role="status">{notice}</p>}
    </section>
    {draft && <form id={datesId} className="settings-detail-panel semester-dates-form" onSubmit={(event) => {
      event.preventDefault();
      const term = { ...draft, code: draft.code.trim() };
      const issue = termError(term);
      if (issue) { setError(issue); return; }
      onSave(term);
      setDraft(null);
      setNotice('Fechas guardadas en el calendario.');
    }}>
      <h3>Fechas del semestre</h3>
      <p>Se guardan dos eventos de día completo en el calendario. La cuenta incluye el último día de clases y usa días corridos.</p>
      <label>Semestre<input value={draft.code} placeholder="2027-1" required onChange={(event) => {
        const code = event.target.value;
        const existing = terms.find((term) => term.code === code.trim());
        setDraft(existing ? { ...existing, code } : { code, start: '', end: '' });
        setError('');
      }} /></label>
      <label>Inicio de clases<input type="date" value={draft.start} required
        onChange={(event) => { setDraft({ ...draft, start: event.target.value }); setError(''); }} /></label>
      <label>Último día de clases<input type="date" value={draft.end} min={draft.start || undefined} required
        onChange={(event) => { setDraft({ ...draft, end: event.target.value }); setError(''); }} /></label>
      {error && <p className="auth-error" role="alert">{error}</p>}
      <button className="primary-button" type="submit">Guardar en el calendario</button>
    </form>}
    {history && <section id={historyId} className="settings-detail-panel semester-history" aria-label="Semestres anteriores">
      <h3>Semestres anteriores</h3>
      {past.length ? <ul>{past.map((term) => <li key={term.code}>
        <div><strong>{term.code}</strong><small>{formatDate(term.start)} al {formatDate(term.end)}</small></div>
        <button type="button" className="ghost-button" aria-label={`Editar semestre ${term.code}`} onClick={() => edit(term)}>Editar</button>
      </li>)}</ul> : <p>Aún no hay semestres finalizados registrados.</p>}
    </section>}
  </>;
}
