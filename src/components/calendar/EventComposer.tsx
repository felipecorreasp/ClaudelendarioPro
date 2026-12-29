import { AlignLeft, Bell, CalendarDays, Clock3, MapPin, Repeat2, X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { calendarCategories, categoryColors, editEntry, eventColors, saveEntry, shiftDate } from './calendarEntries';
import type { CalendarEntry, EntryDraft, Repeat } from './calendarEntries';
import { daysUntil } from './studyPlan';

const repeatLabels: Record<Repeat, string> = {
  none: 'No se repite', daily: 'Diaria', weekly: 'Semanal', monthly: 'Mensual',
};

const reminders = [
  ['0', 'A la hora de inicio'], ['5', '5 minutos antes'], ['10', '10 minutos antes'],
  ['30', '30 minutos antes'], ['60', '1 hora antes'], ['1440', '1 día antes'],
];

export function EventComposer({ entry, editing, readOnly, fromGoogle, busy, externalActions, allDayDefault, onClose, onSave, onDelete }: {
  entry: CalendarEntry;
  editing: boolean;
  readOnly: boolean;
  fromGoogle?: boolean;
  busy?: boolean;
  externalActions?: ReactNode;
  allDayDefault: boolean;
  onClose: () => void;
  onSave: (entry: CalendarEntry) => void;
  onDelete: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const id = useId();
  const [draft, setDraft] = useState(() => editEntry(entry, allDayDefault));
  const [error, setError] = useState('');
  const isTask = draft.kind === 'task';

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    titleRef.current?.focus();
    return () => dialog?.close();
  }, []);

  function update(values: Partial<EntryDraft>) {
    setDraft((current) => ({ ...current, ...values }));
    setError('');
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft.title.trim()) {
      setError('Escribe un título.');
      titleRef.current?.focus();
      return;
    }
    if (!isTask && (draft.endDate < draft.startDate ||
      (!draft.allDay && draft.endDate === draft.startDate && draft.endTime <= draft.startTime))) {
      setError('El término debe ser posterior al inicio.');
      return;
    }
    onSave(saveEntry(entry.id, draft));
  }

  return (
    <dialog className="calendar-composer" ref={dialogRef} aria-labelledby={id + '-heading'} onCancel={(event) => {
      event.preventDefault();
      if (!busy) onClose();
    }}>
      <div className="calendar-composer-heading">
        <h2 id={id + '-heading'}>{readOnly ? entry.title : editing ? 'Editar en el calendario' : 'Crear en el calendario'}</h2>
        <button className="icon-button" type="button" aria-label="Cerrar" disabled={busy} onClick={onClose}><X size={18} /></button>
      </div>
      {readOnly ? <div className="calendar-composer-body">
        <p>{new Intl.DateTimeFormat('es-CL', { dateStyle: 'long' }).format(new Date(entry.date + 'T12:00:00'))} · {
          entry.start === '00:00' && entry.end === '24:00' ? 'Todo el día' : entry.start + '–' + entry.end
        }</p>
        {entry.location && <p>{entry.location}</p>}
        <p>{fromGoogle ? 'Google Calendar · Solo lectura' : 'Horario del curso actual · Académico → Escolar → Horario escolar'}</p>
      </div> : <form onSubmit={submit}>
        <div className="calendar-composer-body">
          <label className="calendar-composer-title">Título
            <input ref={titleRef} type="text" required value={draft.title} onChange={(event) => update({ title: event.target.value })} />
          </label>
          <div className="calendar-composer-tabs" role="tablist" aria-label="Tipo de entrada">
            {(['event', 'task'] as const).map((kind) => (
              <button key={kind} type="button" role="tab" id={id + '-' + kind} aria-selected={draft.kind === kind}
                aria-controls={id + '-panel'} tabIndex={draft.kind === kind ? 0 : -1} onClick={() => update({ kind })}
                onKeyDown={(event) => {
                  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
                  event.preventDefault();
                  const next = event.key === 'Home' ? 'event' : event.key === 'End' ? 'task' : kind === 'event' ? 'task' : 'event';
                  update({ kind: next });
                  document.getElementById(id + '-' + next)?.focus();
                }}>
                {kind === 'event' ? 'Evento' : 'Tarea'}
              </button>
            ))}
          </div>
          <div className="calendar-composer-fields" id={id + '-panel'} role="tabpanel" aria-labelledby={id + '-' + draft.kind}>
            {isTask ? <>
              <div className="calendar-form-section">
                <CalendarDays size={17} aria-hidden="true" />
                <div className="calendar-field-pair">
                  <label>Fecha límite<input type="date" required value={draft.dueDate} onChange={(event) => update({ dueDate: event.target.value })} /></label>
                  <label>Duración estimada (min)
                    <input type="number" min="1" step="1" required value={draft.duration} onChange={(event) => update({ duration: event.target.value })} />
                  </label>
                </div>
              </div>
              <label className="calendar-check calendar-check-inset">
                <input type="checkbox" checked={draft.completed} onChange={(event) => update({ completed: event.target.checked })} /> Completada
              </label>
            </> : <>
              <div className="calendar-form-section calendar-schedule-fields">
                <Clock3 size={17} aria-hidden="true" />
                <div className="calendar-time-fields">
                  <div className="calendar-time-toggle">
                    <label className="calendar-check"><input type="checkbox" checked={draft.allDay} onChange={(event) => update({ allDay: event.target.checked })} /> Todo el día</label>
                    {draft.allDay && <button type="button" className="ghost-button" onClick={() => update({ allDay: false })}>Agregar horario</button>}
                  </div>
                  <div className="calendar-field-pair">
                    <label>Fecha de inicio<input type="date" required value={draft.startDate} onChange={(event) => {
                      const startDate = event.target.value;
                      const duration = draft.startDate && draft.endDate ? daysUntil(draft.startDate, draft.endDate) : 0;
                      update(startDate ? { startDate, endDate: shiftDate(startDate, Math.max(0, duration)) } : { startDate });
                    }} /></label>
                    <label>Fecha de fin<input type="date" required min={draft.startDate} value={draft.endDate} onChange={(event) => update({ endDate: event.target.value })} /></label>
                    {!draft.allDay && <>
                      <label>Hora de inicio<input type="time" required value={draft.startTime} onChange={(event) => update({ startTime: event.target.value })} /></label>
                      <label>Hora de fin<input type="time" required value={draft.endTime} onChange={(event) => update({ endTime: event.target.value })} /></label>
                    </>}
                  </div>
                </div>
              </div>
              <div className="calendar-form-section"><Repeat2 size={17} aria-hidden="true" />
                <label>Repetición<select value={draft.repeat} onChange={(event) => update({ repeat: event.target.value as Repeat })}>
                  {Object.entries(repeatLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select></label>
              </div>
              <div className="calendar-form-section"><MapPin size={17} aria-hidden="true" />
                <label>Lugar<input value={draft.location} onChange={(event) => update({ location: event.target.value })} placeholder="Ej. Sala 203" /></label>
              </div>
              <div className="calendar-form-section"><AlignLeft size={17} aria-hidden="true" />
                <label>Descripción<textarea rows={3} value={draft.description} onChange={(event) => update({ description: event.target.value })} /></label>
              </div>
              <div className="calendar-field-pair calendar-check-inset">
                <label>Categoría<select value={draft.category} onChange={(event) => {
                  const category = event.target.value as CalendarEntry['category'];
                  const defaultColor = eventColors.find((color) => color.legacy === categoryColors[category]) ?? eventColors[0];
                  const previousDefault = eventColors.find((color) => color.legacy === categoryColors[draft.category])?.id;
                  update({ category, colorId: draft.colorId === previousDefault ? defaultColor.id : draft.colorId });
                }}>
                  {calendarCategories.map((category) => <option key={category}>{category}</option>)}
                </select></label>
                <label>Estado<select value={draft.availability} onChange={(event) => update({ availability: event.target.value as EntryDraft['availability'] })}>
                  <option value="opaque">Ocupado</option><option value="transparent">Disponible</option>
                </select></label>
              </div>
              <div className="calendar-form-section"><Bell size={17} aria-hidden="true" />
                <label>Recordatorio
                  <select value={draft.reminder} aria-describedby={id + '-reminder-help'} onChange={(event) => update({ reminder: event.target.value })}>
                    <option value="">Sin recordatorio</option>
                    {reminders.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                  <small id={id + '-reminder-help'}>Se muestra mientras tienes abierto el calendario.</small>
                </label>
              </div>
            </>}
            <fieldset className="calendar-color-picker calendar-check-inset">
              <legend>Color</legend>
              {eventColors.map((color) => <label key={color.id} title={color.label}>
                <input type="radio" name={id + '-color'} value={color.id} aria-label={color.label} checked={draft.colorId === color.id}
                  onChange={() => update({ colorId: color.id })} style={{ background: color.hex }} />
              </label>)}
            </fieldset>
          </div>
          {error && <p className="calendar-form-error" role="alert">{error}</p>}
          {externalActions}
        </div>
        <div className="calendar-composer-footer">
          {editing && <button className="delete-button" type="button" disabled={busy} onClick={() => {
            const label = entry.task ? 'la tarea' : entry.details?.recurrence.length ? 'toda la serie' : 'el evento';
            const copy = entry.googleEventId ? ' También se eliminará su copia vinculada de Google Calendar.' : '';
            if (window.confirm('¿Eliminar ' + label + '?' + copy)) onDelete();
          }}>Eliminar</button>}
          <button className="ghost-button" type="button" disabled={busy} onClick={onClose}>Cancelar</button>
          <button className="primary-button" type="submit" disabled={busy}>{editing && !isTask && draft.repeat !== 'none' ? 'Guardar serie' : 'Guardar'}</button>
        </div>
      </form>}
    </dialog>
  );
}
