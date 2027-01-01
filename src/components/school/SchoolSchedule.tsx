import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { weekdays } from '../calendar/studyPlan';
import { checkSchoolBlock, newSchoolBlock, schoolKinds } from '../calendar/schoolTimetable';
import type { SchoolBlock, SchoolKind, SchoolSchedule as Schedule } from '../calendar/schoolTimetable';
import './schoolSchedule.css';

export function SchoolSchedule({ schedule, onChange }: {
  schedule: Schedule;
  onChange: (update: (schedule: Schedule) => Schedule) => void;
}) {
  const [day, setDay] = useState(0);
  const [draft, setDraft] = useState<SchoolBlock | null>(null);
  const [error, setError] = useState('');
  const blocks = [...schedule.days[day]].sort((a, b) => a.start.localeCompare(b.start));
  const editing = blocks.some(({ id }) => id === draft?.id);
  const departure = blocks.reduce((end, block) => block.end > end ? block.end : end, '');

  const updateDraft = (changes: Partial<SchoolBlock>) => {
    if (!draft) return;
    setDraft({ ...draft, ...changes });
    setError('');
  };

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!draft) return;
    const issue = checkSchoolBlock(blocks, draft);
    if (issue) { setError(issue); return; }
    const saved = { ...draft, title: draft.title.trim(), room: draft.room?.trim() || undefined };
    onChange((current) => ({
      ...current, days: current.days.map((items, index) => index !== day ? items
        : editing ? items.map((item) => item.id === saved.id ? saved : item) : [...items, saved]),
    }));
    setDraft(null);
  };

  return (
    <section className="school-schedule study-workspace" aria-label="Horario semanal del curso">
      <nav className="school-schedule-days" aria-label="Días del horario escolar">
        {weekdays.slice(0, 5).map((name, index) => <button key={name} className="ghost-button" type="button"
          aria-pressed={day === index} onClick={() => { setDay(index); setDraft(null); setError(''); }}>{name}</button>)}
      </nav>
      {draft ? (
        <form className="school-schedule-form" onSubmit={save}>
          <strong>{editing ? 'Editar bloque' : 'Agregar bloque'}</strong>
          <div className="school-schedule-fields">
            <label>Nombre del bloque<input required autoFocus value={draft.title} onChange={(event) => updateDraft({ title: event.target.value })} placeholder="Ej. Matemática" /></label>
            <label>Tipo de bloque<select value={draft.kind} onChange={(event) => updateDraft({ kind: event.target.value as SchoolKind })}>
              {schoolKinds.map((kind) => <option key={kind}>{kind}</option>)}
            </select></label>
            <label>Inicio<input type="time" required value={draft.start} onChange={(event) => updateDraft({ start: event.target.value })} /></label>
            <label>Fin<input type="time" required value={draft.end} onChange={(event) => updateDraft({ end: event.target.value })} /></label>
            <label>Sala<input value={draft.room ?? ''} onChange={(event) => updateDraft({ room: event.target.value })} /></label>
          </div>
          {error && <p className="school-schedule-error" role="alert">{error}</p>}
          <div className="study-actions">
            <button className="primary-button" type="submit">Guardar bloque</button>
            <button className="ghost-button" type="button" onClick={() => { setDraft(null); setError(''); }}>Cancelar</button>
            {editing && <button className="ghost-button school-schedule-remove danger-button" type="button" onClick={() => {
              onChange((current) => ({
                ...current, days: current.days.map((items, index) => index === day ? items.filter(({ id }) => id !== draft.id) : items),
              }));
              setDraft(null);
            }}><Trash2 size={14} /> Eliminar bloque</button>}
          </div>
        </form>
      ) : <button className="ghost-button" type="button" onClick={() => setDraft(newSchoolBlock(blocks))}><Plus size={15} /> Agregar bloque</button>}
      <ul className="school-schedule-list" aria-label={'Jornada escolar del ' + weekdays[day].toLowerCase()}>
        {blocks.map((block) => (
          <li key={block.id}>
            <span className="school-schedule-time">{block.start}–{block.end}</span>
            <div><strong>{block.title}</strong><small>{block.kind}{block.room && ' · ' + block.room}</small></div>
            <button className="icon-button" type="button" aria-label={'Editar bloque de ' + block.title + ', ' + block.start} onClick={() => {
              setDraft(block);
              setError('');
            }}><Pencil size={15} /></button>
          </li>
        ))}
      </ul>
      {departure ? <p className="school-schedule-departure"><strong>{departure}</strong> Salida</p> : <p>Sin bloques este día.</p>}
    </section>
  );
}
