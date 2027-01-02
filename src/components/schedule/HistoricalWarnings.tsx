import { TriangleAlert } from 'lucide-react';
import { useEffect, useId, useMemo, useState } from 'react';
import { loadLocalCourses, localBuscaCursosTerms } from '@/lib/buscacursos';
import { analyzeHistoricalPairs, historicalWarningLevels, historicalWarningMessage, semesterParity, summarizeHistoricalPair } from '@/lib/historicalSchedule';
import type { ConflictClass, HistoricalPair, HistoricalSummary } from '@/lib/historicalSchedule';
import { normalizeCourseCode, ucDays, ucModules } from '@/lib/schedule';
import './historicalWarnings.css';

const labels: Record<ConflictClass, string> = {
  inevitable: 'Inevitable', solo_ayudantia: 'Solo ayudantía', parcial: 'Parcial / Restringido', libre: 'Libre',
};
const formatCount = new Intl.NumberFormat('es-CL');
const typeLabel = (type: string) => type.replace('-', '–');

type Result = { status: 'loading' | 'error' } | { status: 'ready'; pairs: HistoricalPair[] };

export function HistoricalWarnings({ semester, courseCodes }: { semester: string; courseCodes: readonly string[] }) {
  const panelId = useId();
  const [open, setOpen] = useState(false);
  const [ignoreAyudantia, setIgnoreAyudantia] = useState(false);
  const parity = semesterParity(semester);
  const codes = [...new Set(courseCodes.map(normalizeCourseCode).filter(Boolean))].sort();
  const courseKey = codes.join(',');
  return <section className="grades-card uc-card historical-warnings">
    <h3><button type="button" className="historical-warnings-toggle" aria-expanded={open} aria-controls={panelId}
      onClick={() => setOpen(!open)}><TriangleAlert size={16} aria-hidden="true" /><span>Advertencias</span><span aria-hidden="true">{open ? '−' : '+'}</span></button></h3>
    <div id={panelId} hidden={!open}>
      {open && (!parity ? <p>Los topes históricos se comparan entre semestres regulares. TAV queda fuera del análisis.</p>
        : codes.length < 2 ? <p>Agrega al menos dos ramos al horario para ver sus topes históricos.</p>
          : <>
            <p className="historical-warnings-note">Compara las secciones publicadas de cada {parity === '1' ? 'primer' : 'segundo'} semestre con datos. Los filtros del horario actual se aplican por separado.</p>
            <label className="historical-warnings-filter"><input type="checkbox" checked={ignoreAyudantia}
              onChange={(event) => setIgnoreAyudantia(event.target.checked)} /> Ignorar topes donde participa AYU</label>
            <WarningsResults key={courseKey} courseKey={courseKey} semester={semester} ignoreAyudantia={ignoreAyudantia} />
          </>)}
    </div>
  </section>;
}

function WarningsResults({ semester, courseKey, ignoreAyudantia }: { semester: string; courseKey: string; ignoreAyudantia: boolean }) {
  const [result, setResult] = useState<Result>({ status: 'loading' });
  useEffect(() => {
    let canceled = false;
    const terms = localBuscaCursosTerms().filter((term) => semesterParity(term) === semesterParity(semester));
    async function calculate() {
      const catalogs = await Promise.all(terms.map(async (semestre) => ({ semestre, cursos: await loadLocalCourses(semestre) })));
      if (canceled) return;
      const pairs: HistoricalPair[] = [];
      let sliceStart = performance.now();
      for (const pair of analyzeHistoricalPairs(semester, courseKey.split(','), catalogs)) {
        pairs.push(pair);
        if (performance.now() - sliceStart >= 12) {
          await new Promise<void>((resolve) => setTimeout(resolve, 0));
          if (canceled) return;
          sliceStart = performance.now();
        }
      }
      setResult({ status: 'ready', pairs });
    }
    void calculate().catch(() => { if (!canceled) setResult({ status: 'error' }); });
    return () => { canceled = true; };
  }, [semester, courseKey]);

  const summaries = useMemo(() => result.status === 'ready'
    ? result.pairs.map((pair) => summarizeHistoricalPair(pair, ignoreAyudantia)) : [], [result, ignoreAyudantia]);
  if (result.status === 'loading') return <p role="status">Analizando las secciones históricas…</p>;
  if (result.status === 'error') return <p role="alert">No se pudo cargar el historial de horarios.</p>;
  const warnings = summaries.filter(({ n, severidad }) => n > 0 && severidad !== 'libre');
  const missing = summaries.filter(({ n }) => n === 0).length;

  return <div aria-live="polite" className="historical-warning-results">
    {!warnings.length && <p>{missing === summaries.length ? 'Los ramos seleccionados aún no tienen secciones comparables en el historial.'
      : 'No se encontraron topes en las combinaciones evaluables.'}</p>}
    {missing > 0 && missing < summaries.length && <p>{missing === 1 ? 'Un par quedó sin evaluar por falta de datos.' : `${missing} pares quedaron sin evaluar por falta de datos.`}</p>}
    {historicalWarningLevels.map((group) => {
      const items = warnings.filter((item) => item.severidad === group);
      if (!items.length) return null;
      return <div key={group} className="historical-warning-group" data-severity={group}>
        <h4>{labels[group]}</h4>
        {items.map((item) => <Warning key={item.ramos.join('/')} item={item} />)}
      </div>;
    })}
  </div>;
}

function Warning({ item }: { item: HistoricalSummary }) {
  const [a, b] = item.ramos;
  return <article className="historical-warning">
    <div className="historical-warning-heading">
      <strong>{a} y {b}</strong><span className="historical-warning-badge">n = {item.n} · Sem. -{item.paridad}</span>
      {item.n < 2 && <small>Muestra inicial</small>}
    </div>
    <p>{historicalWarningMessage(item)}</p>
    <ul className="historical-warning-types" aria-label="Tipos de tope">
      {item.frecuenciaTipos.map(({ tipo, combinaciones }) => <li key={tipo}>
        {typeLabel(tipo)} <small>· {formatCount.format(combinaciones)}</small>
      </li>)}
    </ul>
    <details className="historical-warning-detail">
      <summary>Ver semestres y secciones</summary>
      <p>{formatCount.format(item.combinacionesLibres)} de {formatCount.format(item.combinacionesTotales)} combinaciones evaluables libres.</p>
      {!!item.combinacionesNoEvaluables && <p>{formatCount.format(item.combinacionesNoEvaluables)} combinaciones omitidas por horario incompleto.</p>}
      {!!item.semestresSinDatos.length && <p>Sin secciones comparables en {item.semestresSinDatos.join(', ')}.</p>}
      <ul>
        {item.semestresEvaluados.map((term) => <li key={term.semestre}>
          {term.semestre} · {labels[term.clasificacion]} · {formatCount.format(term.combinacionesLibres)} de {formatCount.format(term.combinacionesTotales)} libres
        </li>)}
      </ul>
      <p><strong>Ejemplos del último semestre evaluado · {item.ultimoSemestre}</strong></p>
      {!item.ejemplos.length ? <p>Las combinaciones evaluadas en ese semestre estuvieron libres de topes.</p>
        : <ul className="historical-warning-examples">
          {item.ejemplos.map((example) => <li key={`${example.a.nrc}/${example.b.nrc}`}>
            <strong>{a} sección {example.a.seccion || 'sin número'} (NRC {example.a.nrc}) y {b} sección {example.b.seccion || 'sin número'} (NRC {example.b.nrc})</strong>
            <ul>{example.bloques.map(({ day, module, tipos }) => <li key={day + module}>
              {ucDays.find(({ code }) => code === day)?.name} · {module === 'ALM' ? 'Almuerzo' : `Módulo ${module}`} ({ucModules.find(({ code }) => code === module)?.start}) · {tipos.map(typeLabel).join(', ')}
            </li>)}</ul>
          </li>)}
        </ul>}
    </details>
  </article>;
}
