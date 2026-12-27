import { convertPaesScore, getScoredQuestions, paesConversion, paesConversionSource } from '@/data/paesConversion';
import type { PaesTest, ScoreMode } from '@/data/paesConversion';
import { formatPaesScore } from './attempts';
import type { ScoreDraft } from './attempts';

const modeLabels: Record<ScoreMode, string> = { score: 'Puntaje', correct: 'Buenas', wrong: 'Malas' };

export function PaesConversionNote() {
  return <p className="paes-muted">
    Estimaciones con las <a href={paesConversionSource} target="_blank" rel="noreferrer">tablas DEMRE de Invierno, Admisión 2027</a>.
    {' '}Cuenta solo las preguntas consideradas en la tabla.
  </p>;
}

export function PaesScoreInput({ test, label, entry, onChange }: {
  test: PaesTest;
  label: string;
  entry: ScoreDraft;
  onChange: (entry: ScoreDraft) => void;
}) {
  const direct = entry.mode === 'score';
  const scoredQuestions = getScoredQuestions(test);
  const estimated = entry.value === '' ? null : convertPaesScore(test, entry.mode, Number(entry.value), Number(entry.omitted));
  const omitted = Number(entry.omitted);
  const invalid = (entry.value !== '' && estimated === null) || (entry.mode === 'wrong' && (omitted < 0 || omitted > scoredQuestions));

  return <div className="paes-attempt-test">
    <div className="paes-score-label">
      <strong>{label}</strong>
      <small>{paesConversion[test].total} preguntas totales · {scoredQuestions} en la tabla</small>
    </div>
    <select aria-label={`Modo de ingreso de ${label}`} value={entry.mode} onChange={(event) => {
      onChange({ mode: event.target.value as ScoreMode, value: '', omitted: '' });
    }}>
      <option value="score">Puntaje</option>
      <option value="correct">Buenas</option>
      <option value="wrong">Malas</option>
    </select>
    <input aria-label={`${modeLabels[entry.mode]} de ${label}`} type="number" value={entry.value}
      min={direct ? 100 : 0} max={direct ? 1000 : scoredQuestions} step="1"
      aria-invalid={entry.value !== '' && estimated === null}
      placeholder={direct ? '100–1.000' : `0–${scoredQuestions}`}
      onChange={(event) => onChange({ ...entry, value: event.target.value })} />
    {entry.mode === 'wrong' && <label className="paes-omitted-field">Omitidas (opcional)
      <input aria-label={`Omitidas de ${label}`} type="number" min="0" max={scoredQuestions} step="1"
        placeholder="0" value={entry.omitted} onChange={(event) => onChange({ ...entry, omitted: event.target.value })} />
    </label>}
    {!direct && estimated !== null && <output aria-label={`Puntaje estimado de ${label}`}>
      ≈ {formatPaesScore(estimated)} pts
      {entry.mode === 'wrong' && ` · ${scoredQuestions - Number(entry.value) - omitted} buenas`}
    </output>}
    {invalid && <small className="paes-score-error" role="status">{direct
      ? 'Ingresa un puntaje entero entre 100 y 1.000.'
      : `Ingresa cantidades enteras dentro del máximo de ${scoredQuestions} preguntas de la tabla.`}</small>}
  </div>;
}
