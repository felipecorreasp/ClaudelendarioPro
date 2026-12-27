import { Calculator } from 'lucide-react';
import { useId, useState } from 'react';
import { readStoredValue, writeStoredValue } from '@/lib/storage';
import { normalizeUniversityGrade } from '@/lib/universityGrades';
import type { TrackedCourse } from '@/lib/universityGrades';
import { goalCalculator, minimumPendingGrade } from './gradeGoal';
import './courseGoal.css';

const grade = (value: number, places = 1) =>
  value.toLocaleString('es-CL', { minimumFractionDigits: places, maximumFractionDigits: places });
const percent = (value: number) => value.toLocaleString('es-CL', { maximumFractionDigits: 2 }) + ' %';

export function CourseGoal({ course }: { course: TrackedCourse }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  return (
    <div className="uni-goal">
      <button className="ghost-button" type="button" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(!open)}>
        <Calculator size={15} aria-hidden="true" /> ¿Qué nota necesito para pasar?
      </button>
      {open && <GoalPanel course={course} id={panelId} />}
    </div>
  );
}

function GoalPanel({ course, id }: { course: TrackedCourse; id: string }) {
  const key = 'claudelendario-university-goal-v1:' + course.id;
  const [draft, setDraft] = useState(() => {
    const target = readStoredValue<number>(key, 4);
    return Number.isFinite(target) && target >= 1 && target <= 7 ? grade(target, Number.isInteger(target * 10) ? 1 : 2) : '4,0';
  });
  const target = normalizeUniversityGrade(draft);
  const calculator = goalCalculator(course);
  const { pending, completedWeight, pendingWeight, minimum, maximum, total, unresolved } = calculator;
  const targetInputId = id + '-target';
  const errorId = id + '-error';
  const required = target === null ? null : minimumPendingGrade(calculator, target);
  const ready = target !== null && minimum !== null && maximum !== null;
  const secured = ready && minimum >= target;
  const unreachable = ready && maximum < target;
  const remaining = pending.length === 1 ? pending[0] : null;
  const securedMessage = pending.length === 0 ? 'Tu nota final es'
    : pending.some(({ computed }) => computed) ? 'Con el mínimo posible en lo pendiente, tu nota final sería'
    : 'Incluso con 1,0 en todo lo pendiente, tu nota final sería';

  return (
    <section className="uni-goal-panel" id={id} aria-label={'Calculadora de nota meta de ' + course.name}>
      <div className="uni-goal-top">
        <label htmlFor={targetInputId}>Nota meta</label>
        <input id={targetInputId} type="text" inputMode="decimal" value={draft}
          autoComplete="off" aria-invalid={target === null} aria-describedby={target === null ? errorId : undefined}
          onChange={(event) => {
            const value = event.target.value;
            setDraft(value);
            const parsed = normalizeUniversityGrade(value);
            if (parsed !== null) writeStoredValue(key, parsed);
          }} />
        <div className="uni-goal-coverage">
          <span><strong>{percent(completedWeight)}</strong> evaluado</span>
          <span><strong>{percent(pendingWeight)}</strong> pendiente</span>
        </div>
      </div>
      {target === null && <p id={errorId} className="uni-goal-error">Ingresa una nota entre 1,0 y 7,0.</p>}
      {!calculator.valid && <p className="uni-goal-hint">{course.assessments.length
        ? 'Ajusta las ponderaciones a 100 % para calcular la meta. Total configurado: ' + percent(total) + '.'
        : 'Agrega evaluaciones y sus ponderaciones para calcular la meta.'}</p>}
      {calculator.valid && unresolved.length > 0 && <p className="uni-goal-hint">
        Revisa las ponderaciones o los componentes de {unresolved.map(({ name }) => name).join(', ')} para calcular su resultado.
      </p>}
      {ready && (
        <div className="uni-goal-result" role="status">
          <span className={'uni-goal-badge ' + (secured ? 'goal-secured' : unreachable ? 'goal-unreachable' : 'goal-reachable')}>
            {secured ? pending.length ? 'Asegurado' : target === 4 ? 'Ya aprobado' : 'Meta alcanzada'
              : unreachable ? 'Inalcanzable' : 'Meta alcanzable'}
          </span>
          {secured && <p>{securedMessage} <strong>{grade(minimum)}</strong>.</p>}
          {unreachable && <p>{pending.length ? 'Máxima nota final posible: ' : 'Tu nota final es '}<strong>{grade(maximum)}</strong>.</p>}
          {required && <>
            <p>{remaining ? 'Nota mínima en ' + remaining.name : 'Promedio mínimo ponderado pendiente'}{' '}
              <strong>{remaining?.tenths ? grade(required.tenths) : grade(required.hundredths, 2)}</strong>.</p>
            <small>
              Umbral calculado {required.threshold.toLocaleString('es-CL', { minimumFractionDigits: 2, maximumFractionDigits: 6 })}.
              {!remaining?.tenths && <> A un decimal, apunta a {grade(required.tenths)}.</>}
            </small>
          </>}
          <small className="uni-goal-hint">La proyección de la nota final usa redondeo a un decimal.</small>
        </div>
      )}
      {calculator.valid && !unresolved.length && pending.length > 0 && (
        <GoalScenario key={JSON.stringify(pending)} calculator={calculator} target={target} />
      )}
    </section>
  );
}

function GoalScenario({ calculator, target }: { calculator: ReturnType<typeof goalCalculator>; target: number | null }) {
  const { pending, project } = calculator;
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const values = pending.map((item) => {
    const draft = drafts[item.index] ?? '';
    const value = normalizeUniversityGrade(draft);
    const outside = value !== null && (value < (item.minimum ?? 1) || value > (item.maximum ?? 7));
    const needsTenth = value !== null && item.tenths && Math.abs(value * 10 - Math.round(value * 10)) > 1e-8;
    const invalid = Boolean(draft.trim()) && (value === null || outside || needsTenth);
    return { ...item, draft, value, invalid, needsTenth };
  });
  const hasValues = values.some(({ draft }) => draft.trim());
  const valid = values.every(({ invalid }) => !invalid);
  const lower = hasValues && valid ? project(values.map((item) => item.value ?? item.minimum)) : null;
  const upper = hasValues && valid ? project(values.map((item) => item.value ?? item.maximum)) : null;
  const allFilled = values.every(({ value }) => value !== null);

  return (
    <div className="uni-goal-scenario">
      <h4>¿Qué pasa si…?</h4>
      <div className="goal-scenario-fields">
        {values.map((item) => (
          <label key={item.index}>
            <span>{item.computed && 'Resultado de '}{item.name} · {percent(item.weight)}</span>
            <input type="text" inputMode="decimal" placeholder={grade(item.minimum ?? 1) + '–' + grade(item.maximum ?? 7)}
              value={item.draft} aria-invalid={item.invalid}
              onChange={(event) => setDrafts((current) => ({ ...current, [item.index]: event.target.value }))} />
            {item.invalid && <small className="uni-goal-error">{item.needsTenth ? 'Usa un decimal.' :
              'Ingresa una nota entre ' + grade(item.minimum ?? 1, 2) + ' y ' + grade(item.maximum ?? 7, 2) + '.'}</small>}
          </label>
        ))}
      </div>
      <div className="uni-goal-preview" aria-live="polite">
        {lower !== null && upper !== null && (allFilled || lower === upper
          ? <span>Nota final simulada <strong>{grade(lower)}</strong>{target !== null && (lower >= target ? ' · Alcanza la meta' : ' · Bajo la meta')}</span>
          : <span>Rango de nota final <strong>{grade(lower)}–{grade(upper)}</strong></span>)}
        <small>Las notas de prueba se usan solo en este escenario.</small>
      </div>
    </div>
  );
}
