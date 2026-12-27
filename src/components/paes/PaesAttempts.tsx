import { useState } from 'react';
import type { FormEvent } from 'react';
import { convertPaesScore, paesTests } from '@/data/paesConversion';
import type { PaesTest } from '@/data/paesConversion';
import { formatAttemptDate, formatPaesScore, getAttemptScore, scenarios, venues } from './attempts';
import type { PaesAttempt, Scenario, ScoreDraft, Venue } from './attempts';
import { PaesChart } from './PaesChart';
import { PaesConversionNote, PaesScoreInput } from './PaesScoreInput';

const blankResult: ScoreDraft = { mode: 'score', value: '', omitted: '' };

function today() {
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, '0')).join('-');
}

function AttemptForm({ attempt, nextNumber, onSave, onCancel }: {
  attempt?: PaesAttempt;
  nextNumber: number;
  onSave: (attempt: PaesAttempt) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(attempt?.name ?? `Ensayo ${nextNumber}`);
  const [date, setDate] = useState(() => attempt?.date ?? today());
  const [venue, setVenue] = useState<Venue | ''>(attempt?.venue ?? '');
  const [draft, setDraft] = useState<Partial<Record<PaesTest, ScoreDraft>>>(() => {
    const initial: Partial<Record<PaesTest, ScoreDraft>> = {};
    for (const { key } of paesTests) {
      const result = attempt?.results[key];
      if (!result || !attempt) continue;
      if (result.mode === 'wrong' && result.omitted === undefined) {
        initial[key] = { ...blankResult, value: String(getAttemptScore(attempt, key) ?? '') };
      } else {
        initial[key] = { mode: result.mode, value: String(result.value), omitted: String(result.omitted || '') };
      }
    }
    return initial;
  });
  const [error, setError] = useState('');

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const results: PaesAttempt['results'] = {};
    for (const { key, label } of paesTests) {
      const entry = draft[key];
      if (!entry?.value) {
        if (entry?.mode === 'wrong' && entry.omitted !== '') {
          setError(`Ingresa la cantidad de malas de ${label}.`);
          return;
        }
        continue;
      }
      const value = Number(entry.value);
      const omitted = Number(entry.omitted);
      const score = convertPaesScore(key, entry.mode, value, omitted);
      if (score === null) {
        setError(`Revisa el valor de ${label}.`);
        return;
      }
      const previous = attempt?.results[key];
      if (attempt && previous?.mode === 'wrong' && previous.omitted === undefined && entry.mode === 'score' && value === getAttemptScore(attempt, key)) {
        results[key] = previous;
      } else {
        results[key] = { mode: entry.mode, value, ...(entry.mode === 'wrong' ? { omitted } : {}) };
      }
    }
    if (!Object.keys(results).length) {
      setError('Ingresa el resultado de al menos una prueba.');
      return;
    }
    setError('');
    onSave({ id: attempt?.id ?? String(nextNumber), name: name.trim() || `Ensayo ${nextNumber}`, date, venue, results, included: attempt?.included ?? true });
  }

  return (
    <form className="paes-attempt-form" onSubmit={submit} onChange={() => setError('')}>
      <div className="paes-attempt-metadata">
        <label>Nombre<input value={name} onChange={(event) => setName(event.target.value)} maxLength={80} required /></label>
        <label>Fecha<input type="date" value={date} onChange={(event) => setDate(event.target.value)} required /></label>
        <label>Dónde se rindió (opcional)
          <select value={venue} onChange={(event) => setVenue(event.target.value as Venue | '')}>
            <option value="">Sin indicar</option>
            {venues.map((option) => <option key={option}>{option}</option>)}
          </select>
        </label>
      </div>
      <fieldset className="paes-attempt-tests">
        <legend>Resultados por prueba</legend>
        <p className="paes-muted">Deja en blanco las pruebas que no rendiste.</p>
        <PaesConversionNote />
        {paesTests.map(({ key, label }) => <PaesScoreInput key={key} test={key} label={label}
          entry={draft[key] ?? blankResult} onChange={(entry) => setDraft((current) => ({ ...current, [key]: entry }))} />)}
      </fieldset>
      <div className="paes-attempt-actions">
        <button type="submit" className="primary-button">Guardar ensayo</button>
        <button type="button" className="ghost-button" onClick={onCancel}>Cancelar</button>
        {error && <span role="alert">{error}</span>}
      </div>
    </form>
  );
}

export function PaesAttempts({ attempts, included, stats, scenario, onScenario, onChange }: {
  attempts: PaesAttempt[];
  included: PaesAttempt[];
  stats: Partial<Record<PaesTest, Record<Scenario, number>>>;
  scenario: Scenario | null;
  onScenario: (scenario: Scenario | null) => void;
  onChange: (attempts: PaesAttempt[]) => boolean;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const [storageError, setStorageError] = useState(false);

  function save(next: PaesAttempt[]) {
    const saved = onChange(next);
    setStorageError(!saved);
    return saved;
  }

  return (
    <>
      <section className="paes-card paes-attempt-panel">
        <div className="card-title-row paes-attempt-heading">
          <div><h3>Mis Ensayos PAES</h3><p>Registra tus resultados para seguir tu evolución.</p></div>
          <button type="button" className="primary-button" disabled={editing === 'new'} onClick={() => setEditing('new')}>Nuevo ensayo</button>
        </div>
        {editing !== null && <AttemptForm key={editing} attempt={attempts.find((attempt) => attempt.id === editing)} nextNumber={attempts.length + 1}
          onSave={(updated) => {
            const next = editing === 'new' ? [...attempts, updated] : attempts.map((attempt) => attempt.id === updated.id ? updated : attempt);
            if (save(next)) setEditing(null);
          }} onCancel={() => setEditing(null)} />}
        {storageError && <p role="alert">No se pudieron guardar los cambios en este navegador.</p>}
        {attempts.length > 0 && <ul className="paes-attempt-list">
          {[...attempts].sort((a, b) => b.date.localeCompare(a.date)).map((attempt) => <li key={attempt.id}>
            <div><strong>{attempt.name}</strong><small>{formatAttemptDate(attempt.date)}{attempt.venue && ` · ${attempt.venue}`}</small></div>
            <button type="button" className="ghost-button" aria-label={`Editar ${attempt.name}`} disabled={editing === attempt.id} onClick={() => setEditing(attempt.id)}>Editar</button>
          </li>)}
        </ul>}
      </section>

      <section className="paes-card paes-attempt-panel">
        <div className="card-title-row"><div><h3>Resumen de Ensayos</h3><p>Selecciona qué ensayos incluir en las estadísticas y las gráficas.</p></div></div>
        {attempts.length === 0 ? <p className="paes-muted">Registra tu primer ensayo para ver el resumen.</p> : <>
          <fieldset className="paes-attempt-selection">
            <legend>Ensayos incluidos ({included.length} de {attempts.length})</legend>
            <div>
              {attempts.map((attempt) => <label key={attempt.id}>
                <input type="checkbox" checked={attempt.included} onChange={(event) => {
                  const included = event.target.checked;
                  save(attempts.map((item) => item.id === attempt.id ? { ...item, included } : item));
                }} />
                {attempt.name} <small>{formatAttemptDate(attempt.date)}</small>
              </label>)}
            </div>
          </fieldset>
          <div className="paes-scroll-region" tabIndex={0} role="region" aria-label="Estadísticas por prueba">
            <table className="paes-data-table">
              <thead><tr><th scope="col">Prueba</th><th scope="col">Mejor puntaje</th><th scope="col">Peor puntaje</th><th scope="col">Promedio</th><th scope="col">Rango (mín–máx)</th></tr></thead>
              <tbody>{paesTests.map(({ key, label }) => {
                const row = stats[key];
                return <tr key={key}><th scope="row">{label}</th>
                  <td>{formatPaesScore(row?.best)}</td><td>{formatPaesScore(row?.worst)}</td><td>{formatPaesScore(row?.average)}</td>
                  <td>{row ? `${formatPaesScore(row.worst)}–${formatPaesScore(row.best)}` : '—'}</td>
                </tr>;
              })}</tbody>
            </table>
          </div>
          <div className="paes-scenarios">
            <h4>Aplicar al simulador</h4>
            <p className="paes-muted">Cada escenario combina los resultados por prueba. Puedes comparar el rango ponderado en las carreras que encuentres.</p>
            <div className="paes-attempt-actions">
              {[...scenarios, { key: null, label: 'Puntajes manuales' }].map(({ key, label }) => (
                <button key={label} type="button" className="ghost-button" aria-pressed={scenario === key}
                  disabled={key !== null && included.length === 0} onClick={() => onScenario(key)}>{label}</button>
              ))}
            </div>
          </div>
          <div className="paes-test-evolution">
            <h4>Evolución por prueba</h4>
            <PaesChart label="Evolución de puntajes por prueba" attempts={included} series={paesTests.map(({ key, label, color }) => ({
              label, color, values: included.map((attempt) => getAttemptScore(attempt, key)),
            }))} emptyMessage="Incluye ensayos con puntajes para ver la evolución." />
          </div>
        </>}
      </section>
    </>
  );
}
