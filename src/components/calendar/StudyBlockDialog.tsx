import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { PlannedEvent } from './studyPlan';

interface Props {
  block: PlannedEvent;
  creating?: boolean;
  busy?: boolean;
  externalActions?: ReactNode;
  onClose: () => void;
  onStart: () => void;
  onSave: (block: PlannedEvent) => void;
  onDelete: () => void;
}

export function StudyBlockDialog({ block, creating, busy, externalActions, onClose, onStart, onSave, onDelete }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [editing, setEditing] = useState(Boolean(creating));
  const [draft, setDraft] = useState(block);
  const [error, setError] = useState('');
  useEffect(() => {
    const node = dialog.current;
    node?.showModal();
    return () => node?.close();
  }, []);

  return (
    <dialog ref={dialog} className="study-dialog study-workspace" aria-labelledby="study-block-title"
      onCancel={(event) => { event.preventDefault(); if (!busy) onClose(); }}>
      <div className="study-panel-heading">
        <h2 id="study-block-title">{creating ? 'Nuevo bloque de estudio' : editing ? 'Editar bloque de estudio' : block.title}</h2>
        <button type="button" className="ghost-button" disabled={busy} onClick={onClose}>Cerrar</button>
      </div>
      {editing ? <form className="study-edit-form" onSubmit={(event) => {
        event.preventDefault();
        const title = draft.title.trim();
        if (!title || draft.start >= draft.end) {
          setError('Ingresa un título y una hora de fin posterior al inicio.');
          return;
        }
        onSave({ ...draft, title });
      }}>
        <label>Título<input required value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} /></label>
        <label>Fecha<input required type="date" value={draft.date} onChange={(event) => setDraft({ ...draft, date: event.target.value })} /></label>
        <div className="study-form-row">
          <label>Inicio<input required type="time" value={draft.start} onChange={(event) => setDraft({ ...draft, start: event.target.value })} /></label>
          <label>Fin<input required type="time" value={draft.end} onChange={(event) => setDraft({ ...draft, end: event.target.value })} /></label>
        </div>
        {error && <p role="alert">{error}</p>}
        <div className="study-actions">
          <button type="submit" className="primary-button">Guardar bloque</button>
          <button type="button" className="ghost-button" onClick={() => {
            if (creating) onClose();
            else { setEditing(false); setDraft(block); setError(''); }
          }}>Cancelar</button>
        </div>
      </form> : <>
        <p>{new Date(block.date + 'T12:00:00').toLocaleDateString('es-CL', { dateStyle: 'long' })} · {block.start}–{block.end}</p>
        <div className="study-actions">
          <button type="button" className="primary-button" disabled={busy} onClick={onStart}>Estudiar este bloque</button>
          <button type="button" className="ghost-button" disabled={busy} onClick={() => setEditing(true)}>Editar</button>
          <button type="button" className="delete-button" disabled={busy} onClick={() => {
            if (!block.googleEventId || window.confirm('¿Eliminar el bloque y su copia de Google Calendar?')) onDelete();
          }}>Eliminar bloque</button>
        </div>
        {externalActions}
      </>}
    </dialog>
  );
}
