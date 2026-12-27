import { useId, useState } from 'react';
import type { ScheduleCourse } from '@/lib/schedule';
import { parseScheduleText, scheduleTextHeader } from './parseScheduleText';
import './scheduleTextImport.css';

const example = 'MAT1610 / 1 / 12345 / Cálculo I / Ana Pérez / L-W-V:1 / A101 / San Joaquín';

export function ScheduleTextImport({ onImport }: { onImport: (courses: ScheduleCourse[]) => void }) {
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const helpId = useId();
  const errorId = useId();

  return <details className="grades-card uc-card uc-text-import">
    <summary>Importar horario desde texto</summary>
    <form onSubmit={(event) => {
      event.preventDefault();
      let courses: ScheduleCourse[];
      try {
        courses = parseScheduleText(text);
      } catch (issue) {
        setError(issue instanceof Error ? issue.message : 'No se pudo importar el horario.');
        return;
      }
      onImport(courses);
      setText('');
      setError('');
    }}>
      <div id={helpId} className="uc-text-import-help">
        <p>Escribe una línea por sección con los ocho campos en este orden. Puedes dejar vacíos los campos salvo sigla, NRC y módulos.</p>
        <pre><code>{scheduleTextHeader}{'\n'}{example}</code></pre>
        <p>Separa grupos de módulos con punto y coma y repite la sigla y el NRC si cambias de sala. Los bloques se importan como cátedra. Si el NRC ya existe en el ramo, se reemplazan sus bloques.</p>
      </div>
      <label>Horario en texto
        <textarea rows={5} spellCheck={false} value={text} placeholder={example} required
          aria-describedby={error ? `${helpId} ${errorId}` : helpId} aria-invalid={Boolean(error)}
          onChange={(event) => { setText(event.target.value); setError(''); }} />
      </label>
      {error && <p id={errorId} className="uc-inline-error" role="alert">{error}</p>}
      <button className="primary-button" type="submit">Importar horario</button>
    </form>
  </details>;
}
