import { Search, Target } from 'lucide-react';
import { useEffect, useState } from 'react';
import { getNemScore, nemGroups, nemSource } from '@/data/nemScores';
import type { NemGroup } from '@/data/nemScores';
import { admissionReferences, comparisonYears } from '@/data/paesCutoffs';
import type { AdmissionReference, ComparisonYear, Ponderaciones, ResultadoAdmision } from '@/data/paesCutoffs';
import { convertPaesScore, paesTests } from '@/data/paesConversion';
import type { PaesTest } from '@/data/paesConversion';
import { formatGrade, getNem, nemLevels, parseGrade } from '@/lib/schoolGrades';
import { readStoredValue, writeStoredValue } from '@/lib/storage';
import { attemptsStorageKey, formatPaesScore, getAttemptScore, scenarios, summarizeAttempts } from './paes/attempts';
import type { PaesAttempt, Scenario, ScoreDraft, TestScores } from './paes/attempts';
import { PaesAttempts } from './paes/PaesAttempts';
import { PaesChart } from './paes/PaesChart';
import { PaesConversionNote, PaesScoreInput } from './paes/PaesScoreInput';
import './paes/paesAttempts.css';

const universities = [...new Set(admissionReferences.map((item) => item.universidad))];
const historicalYears = comparisonYears.filter((year) => year !== 2027);
const weightFields = [
  { key: 'nem', label: 'NEM' },
  { key: 'ranking', label: 'Ranking' },
  { key: 'lectora', label: 'Competencia Lectora' },
  { key: 'm1', label: 'Matemática M1' },
  { key: 'm2', label: 'Matemática M2' },
  { key: 'ciencias', label: 'Ciencias' },
  { key: 'historia', label: 'Historia' },
  { key: 'electiva', label: 'Historia o Ciencias (mayor puntaje)' },
] as const;
const groups: NemGroup[] = ['A', 'B', 'C'];
const storageKey = 'claudelendario-paes-simulation';
const weightsStorageKey = 'claudelendario-paes-weights';
const programId = (item: AdmissionReference) => [item.sigla, item.carrera, item.sede].join('|');
const admissionMetrics = [
  ['primerMatriculado', 'Primer matriculado'],
  ['ultimoSeleccionado', 'Último seleccionado'],
  ['ultimoMatriculado', 'Último matriculado'],
  ['puntajeMinimoPostulacion', 'Ponderado mínimo de postulación'],
  ['maximoSeleccion', 'Máximo de selección'],
  ['minimoSeleccion', 'Mínimo de selección'],
  ['primerSeleccionado', 'Primer seleccionado'],
  ['cortePonderado', 'Corte ponderado'],
  ['promedioPonderado', 'Promedio ponderado'],
  ['promedioLectoraM1', 'Promedio Lectora–M1'],
] as const;

function loadCustomWeights() {
  const stored = readStoredValue<Partial<Record<string, Ponderaciones>>>(weightsStorageKey, {});
  const migrated = { ...stored };
  for (const item of admissionReferences) {
    const previous = item.clavePonderaciones;
    const id = programId(item);
    if (previous && previous !== id && stored[previous]) {
      migrated[id] ??= stored[previous];
      delete migrated[previous];
    }
  }
  return migrated;
}

function defaultWeights(item: AdmissionReference, year: ComparisonYear): Ponderaciones {
  if (year === 2027) {
    const record = item.admision2027;
    if (!record) return { nem: null, ranking: null, lectora: null, m1: null, m2: null, ciencias: null, historia: null, electiva: null };
    const weights = record.ponderaciones;
    if (record.electivaHistoriaOCiencias === true) {
      const electiva = weights.ciencias === weights.historia ? weights.ciencias : null;
      return { ...weights, ciencias: 0, historia: 0, electiva };
    }
    return { ...weights, electiva: record.electivaHistoriaOCiencias === false ? 0 : null };
  }

  if (item.ponderacionesExternas) return item.ponderacionesExternas.valores;

  const weights = item.ponderaciones;
  const electiva = weights.ciencias !== null && weights.ciencias > 0 && weights.ciencias === weights.historia
    ? weights.ciencias
    : 0;
  // El PDF repite el porcentaje en ambas pruebas cuando comparten la electiva.
  return electiva ? { ...weights, ciencias: 0, historia: 0, electiva } : { ...weights, electiva };
}

function weightedScore(weights: Ponderaciones, tests: TestScores, nem: number | null, ranking: number | null) {
  const { lector, m1, m2, ciencias, historia } = tests;
  const electiva = ciencias === undefined || historia === undefined
    ? ciencias ?? historia
    : Math.max(ciencias, historia);
  const validRanking = ranking !== null && Number.isInteger(ranking) && ranking >= 100 && ranking <= 1000 ? ranking : null;
  const scores = { nem, ranking: validRanking, lectora: lector, m1, m2, ciencias, historia, electiva };
  let total = 0;
  let weighted = 0;

  for (const { key } of weightFields) {
    const weight = weights[key];
    const score = scores[key];
    if (weight == null || (weight > 0 && score == null)) return null;
    total += weight;
    weighted += weight * (score ?? 0);
  }

  return Math.abs(total - 100) < 0.000001 ? weighted / 100 : null;
}

function getCutoff(item: AdmissionReference, year: ComparisonYear) {
  const result = item.resultados?.[year];
  if (result) {
    const comparisonMetrics = [
      [result.ultimoSeleccionado, 'Último seleccionado'],
      [result.ultimoMatriculado, 'Último matriculado'],
      [result.minimoSeleccion, 'Mínimo de selección publicado'],
      [result.cortePonderado, 'Corte ponderado'],
    ] as const;
    for (const [puntaje, metrica] of comparisonMetrics) {
      if (puntaje !== undefined) return { puntaje, metrica, fuente: result.fuente, externa: false };
    }
  }

  const official = item.cortes[year];
  if (official != null) return { puntaje: official, fuente: item.fuente?.split(' | ')[0], externa: false, metrica: 'Corte publicado' };

  const reference = item.cortesExternos?.[year];
  return reference && { ...reference, externa: true };
}

function formatDifference(value: number) {
  return (value > 0 ? '+' : '') + formatGrade(value) + ' pts';
}

function AdmissionDetails({ item, year }: { item: AdmissionReference; year: ComparisonYear }) {
  const result = item.resultados?.[year];
  const first = item.resultados?.[2023]?.ultimoMatriculado;
  const last = item.resultados?.[2026]?.ultimoMatriculado;

  return (
    <div className="paes-admission-details">
      <strong>Datos de admisión {year}</strong>
      {result ? (
        <>
          <dl className="paes-admission-metrics">
            {admissionMetrics.map(([key, label]) => result[key] !== undefined &&
              <div key={key}><dt>{label}</dt><dd>{formatGrade(result[key])}</dd></div>
            )}
            {result.vacantes !== undefined && <div><dt>Vacantes {result.tipoVacantes}</dt><dd>{result.vacantes}</dd></div>}
            {result.vacantesComplementarias !== undefined && <div><dt>Vacantes MC</dt><dd>{result.vacantesComplementarias}</dd></div>}
            {result.convocados !== undefined && <div><dt>Convocados</dt><dd>{result.convocados}</dd></div>}
          </dl>
          {item.sigla === 'USM' && <p>La tabla identifica las vacantes como DEMRE 2026. Las columnas de puntajes de selección no indican el año.</p>}
          <a href={result.fuente} target="_blank" rel="noreferrer">Fuente de admisión</a>
        </>
      ) : <p>Sin datos de admisión adicionales para {year}.</p>}
      {item.fuenteRequisitos && <>
        <p>
          {item.exigeM2 ? 'Exige M2' : 'Sin requisito de M2 publicado para esta carrera'}
          {item.exigePruebaEspecial && ' · Exige prueba especial'}
        </p>
        <a href={item.fuenteRequisitos} target="_blank" rel="noreferrer">Fuente de requisitos</a>
      </>}
      {item.sigla === 'UC' && first !== undefined && last !== undefined && (
        <div className="paes-trend">
          <strong>Último matriculado 2023–2026 · {formatDifference(Math.round((last - first) * 100) / 100)}</strong>
          <ol aria-label="Historial de puntajes y vacantes">
            {historicalYears.map((option) => {
              const record = item.resultados?.[option];
              return <li key={option} className={option === year ? 'paes-trend-current' : undefined}>
                <span>{option}</span>
                <strong>{formatGrade(record?.ultimoMatriculado)}</strong>
                <small>{record?.vacantes} vacantes ocupadas</small>
              </li>;
            })}
          </ol>
        </div>
      )}
    </div>
  );
}

function Admission2027Details({ item, weights }: { item: AdmissionReference; weights: Ponderaciones }) {
  const admission = item.admision2027;
  const external = item.referenciaPdf;
  return <div className="paes-admission-details">
    <strong>Oferta de Admisión 2027</strong>
    {admission?.fuenteUrl ? <>
      <dl className="paes-admission-metrics">
        <div><dt>Código DEMRE confirmado</dt><dd>{admission.codigoDemre ?? 'Sin dato'}</dd></div>
        <div><dt>Vacantes regulares</dt><dd>{admission.vacantes ?? 'Sin dato'}</dd></div>
        <div><dt>Ponderado mínimo de postulación</dt><dd>{admission.puntajeMinimoPostulacion ?? 'Sin dato'}</dd></div>
        <div><dt>Exige M2</dt><dd>{admission.exigeM2 === null ? 'Sin dato' : admission.exigeM2 ? 'Sí' : 'No'}</dd></div>
        <div><dt>Electiva Historia o Ciencias</dt><dd>{admission.electivaHistoriaOCiencias === null ? 'Sin dato' : admission.electivaHistoriaOCiencias ? 'Sí · mayor puntaje disponible' : 'No'}</dd></div>
      </dl>
      {Object.values(weights).some((weight) => weight !== null) && <dl className="paes-admission-metrics">
        {weightFields.map(({ key, label }) => {
          if (admission.electivaHistoriaOCiencias === true && (key === 'ciencias' || key === 'historia')) return null;
          return <div key={key}><dt>{label}</dt><dd>{weights[key] === null ? 'Sin dato' : `${weights[key]} %`}</dd></div>;
        })}
      </dl>}
      {admission.nota && <p>{admission.nota}</p>}
      <a href={admission.fuenteUrl} target="_blank" rel="noreferrer">Consultar fuente oficial</a>
    </> : <p>El PDF no confirma requisitos de Admisión 2027 para esta carrera.</p>}
    {external && <div className="paes-secondary-data">
      <span className="paes-reference-badge">Referencia externa (no oficial)</span>
      <dl className="paes-admission-metrics">
        {external.codigo && <div><dt>Código referencial</dt><dd>{external.codigo}</dd></div>}
        {external.ponderaciones && <div><dt>Ponderaciones referenciales</dt><dd>{external.ponderaciones}</dd></div>}
        {external.vacantes !== undefined && <div><dt>Vacantes 2027 referenciales</dt><dd>{external.vacantes}</dd></div>}
        {external.minimo && <div><dt>Mínimo referencial</dt><dd>{external.minimo}</dd></div>}
        {external.corte && <div><dt>Corte referencial (selección / matrícula)</dt><dd>{external.corte}</dd></div>}
      </dl>
      <p>Fuentes citadas por el PDF · {external.fuente}</p>
      {external.nota && <p>{external.nota}</p>}
    </div>}
  </div>;
}

function admissionCount(result?: ResultadoAdmision) {
  if (result?.vacantes !== undefined) return result.vacantes + ' vacantes ' + (result.tipoVacantes ?? '');
  if (result?.convocados !== undefined) return result.convocados + ' convocados';
}

const initialSimulation = {
  scores: { lector: null, m1: null, m2: null, ciencias: null, historia: null, ranking: null } as Record<PaesTest | 'ranking', number | null>,
  entries: {} as Partial<Record<PaesTest, ScoreDraft>>,
  group: 'A' as NemGroup,
  nemGrade: null as number | null,
  nemScore: null as number | null,
};

const normalizeSearch = (text: string) => text.toLocaleLowerCase('es-CL').normalize('NFD').replace(/\p{Diacritic}/gu, '');

export function PaesSimulator({ annualAverages }: { annualAverages: (number | null)[] }) {
  const [simulation, setSimulation] = useState(() => readStoredValue(storageKey, initialSimulation));
  const [search, setSearch] = useState('');
  const [selectedUniversity, setSelectedUniversity] = useState('');
  const [year, setYear] = useState<ComparisonYear>(2027);
  const [attempts, setAttempts] = useState(() => readStoredValue<PaesAttempt[]>(attemptsStorageKey, []));
  const [scenario, setScenario] = useState<Scenario | null>(null);
  const [chartProgram, setChartProgram] = useState<string | null>(null);
  const [weightEditor, setWeightEditor] = useState<string | null>(null);
  const [openAdmission, setOpenAdmission] = useState<string | null>(null);
  const [customWeights, setCustomWeights] = useState(loadCustomWeights);
  const [editor, setEditor] = useState<'grade' | 'score' | null>(null);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    writeStoredValue(storageKey, simulation);
  }, [simulation]);

  useEffect(() => {
    writeStoredValue(weightsStorageKey, customWeights);
  }, [customWeights]);

  const automaticGrade = getNem(annualAverages);
  const annualCount = annualAverages.filter((grade) => grade !== null).length;
  const grade = simulation.nemGrade ?? automaticGrade;
  const convertedScore = getNemScore(grade, simulation.group);
  const nemScore = simulation.nemScore ?? convertedScore;
  const included = attempts.filter((attempt) => attempt.included).sort((a, b) => a.date.localeCompare(b.date));
  const summary = summarizeAttempts(included);
  const activeScenario = included.length ? scenario : null;
  const scenarioLabel = scenarios.find(({ key }) => key === activeScenario)?.label;
  const manualScores: TestScores = {};
  for (const { key } of paesTests) {
    const entry = simulation.entries?.[key];
    if (entry?.value === '') continue;
    const score = entry
      ? convertPaesScore(key, entry.mode, Number(entry.value), Number(entry.omitted))
      : simulation.scores[key];
    if (score !== null) manualScores[key] = score;
  }
  const scores = activeScenario ? summary.scores[activeScenario] : manualScores;
  const keywords = normalizeSearch(search.trim()).split(/\s+/).filter(Boolean);
  const hasCareerFilters = Boolean(keywords.length || selectedUniversity);
  const filtered = hasCareerFilters ? admissionReferences.filter((item) => {
    if (year !== 2027 && item.soloAdmision2027) return false;
    if (selectedUniversity && item.universidad !== selectedUniversity) return false;
    const record = year === 2027 ? item.admision2027 : undefined;
    const searchable = normalizeSearch([item.carrera, record?.carrera, item.sede, item.universidad, item.sigla,
      year === 2027 ? record?.codigoDemre : item.codigoDemre].join(' '));
    return keywords.every((word) => searchable.includes(word));
  }) : [];

  function saveAttempts(next: PaesAttempt[]) {
    try {
      writeStoredValue(attemptsStorageKey, next);
      setAttempts(next);
      if (!next.some((attempt) => attempt.included)) setScenario(null);
      return true;
    } catch {
      return false;
    }
  }

  const openEditor = (field: 'grade' | 'score', value: number | null) => {
    setEditor(field);
    setDraft(value === null ? '' : String(value));
    setError('');
  };

  return (
    <div className="paes-content">
      <div className="paes-intro">
        <div><span className="eyebrow">ORIENTACIÓN PAES</span><h2>Simulador PAES</h2><p>Compara tu puntaje ponderado para cada carrera con su referencia de admisión.</p></div>
      </div>

      <div className="paes-grid">
        <div className="paes-card simulator-card">
          <div className="card-title-row">
            <div><h3>Simulador de puntajes</h3><p>{scenarioLabel ?? 'Ingresa tus puntajes en la escala de 100 a 1.000.'}</p></div>
            <Target size={20} className="muted-icon" aria-hidden="true" />
          </div>
          <div className="slider-list paes-simulator-inputs">
            {!activeScenario && <PaesConversionNote />}
            {paesTests.map(({ key, label }) => activeScenario ? (
              <div className="slider-row" key={key}><span>{label}</span><div><output className="paes-scenario-score">{formatPaesScore(scores[key])}</output></div></div>
            ) : <PaesScoreInput key={key} test={key} label={label}
              entry={simulation.entries?.[key] ?? { mode: 'score', value: simulation.scores[key]?.toString() ?? '', omitted: '' }}
              onChange={(entry) => setSimulation((current) => ({ ...current, entries: { ...current.entries, [key]: entry } }))} />)}
            <label className="slider-row">
              <span>Ranking</span>
              <div><input type="number" min="100" max="1000" step="1" placeholder="100–1.000" value={simulation.scores.ranking ?? ''} onChange={(event) => {
                const number = event.target.valueAsNumber;
                const value = Number.isFinite(number) ? number : null;
                setSimulation((current) => ({ ...current, scores: { ...current.scores, ranking: value } }));
              }} /></div>
            </label>
            <div className="paes-nem-score">
              <span>Puntaje NEM</span>
              <output>{nemScore ?? '—'}</output>
              <button className="ghost-button" onClick={() => openEditor('score', nemScore)}>{simulation.nemScore === null ? 'Ingresar puntaje NEM' : 'Editar puntaje NEM'}</button>
              {simulation.nemScore !== null && <button className="school-text-button" onClick={() => { setEditor(null); setSimulation((current) => ({ ...current, nemScore: null })); }}>Usar conversión automática</button>}
            </div>
          </div>
          {editor === 'score' && (
            <form className="school-inline-form" onSubmit={(event) => {
              event.preventDefault();
              const score = Number(draft.trim());
              if (!Number.isInteger(score) || score < 100 || score > 1000) {
                setError('Ingresa un puntaje entero entre 100 y 1.000.');
                return;
              }
              setSimulation((current) => ({ ...current, nemScore: score }));
              setEditor(null);
            }}>
              <label>Puntaje NEM manual<input inputMode="numeric" required value={draft} onChange={(event) => { setDraft(event.target.value); setError(''); }} /></label>
              <button className="primary-button" type="submit">Guardar</button>
              <button className="ghost-button" type="button" onClick={() => setEditor(null)}>Cancelar</button>
              {error && <small role="alert">{error}</small>}
            </form>
          )}
        </div>

        <div className="paes-card nem-card">
          <div className="card-title-row">
            <div>
              <h3>Tu NEM</h3>
              <p>{simulation.nemGrade !== null ? 'Promedio ingresado a mano' : 'Promedio de ' + annualCount + ' de 4 niveles'}</p>
            </div>
            <span className="nem-badge">{formatGrade(grade)}</span>
          </div>
          <div className="nem-year-list">
            {nemLevels.map((level, index) => (
              <div key={level}><span>{level}</span><strong>{formatGrade(annualAverages[index])}</strong></div>
            ))}
          </div>
          {simulation.nemGrade === null && annualCount < 4 && <p className="nem-hint">{annualCount ? 'El NEM es provisional hasta completar los cuatro niveles.' : 'Registra un promedio anual en Notas o ingresa tu NEM a mano.'}</p>}
          <label className="nem-group">Modalidad educativa
            <select value={simulation.group} onChange={(event) => {
              const group = event.target.value as NemGroup;
              setSimulation((current) => ({ ...current, group }));
            }}>
              {groups.map((group) => <option key={group} value={group}>{nemGroups[group]}</option>)}
            </select>
          </label>
          <p className="nem-hint">
            {grade !== null && convertedScore === null ? 'La tabla de conversión comienza en 4,00.' : 'Conversión a puntaje para Admisión 2026 y 2027.'}
            {' '}<a href={nemSource} target="_blank" rel="noreferrer">Tabla oficial Mineduc</a>
          </p>
          {editor === 'grade' ? (
            <form className="school-inline-form" onSubmit={(event) => {
              event.preventDefault();
              const manualGrade = parseGrade(draft);
              if (manualGrade === null) {
                setError('Ingresa un promedio de 1,00 a 7,00 con hasta dos decimales.');
                return;
              }
              setSimulation((current) => ({ ...current, nemGrade: manualGrade }));
              setEditor(null);
            }}>
              <label>Promedio NEM manual<input inputMode="decimal" required value={draft} onChange={(event) => { setDraft(event.target.value); setError(''); }} /></label>
              <button className="primary-button" type="submit">Guardar</button>
              <button className="ghost-button" type="button" onClick={() => setEditor(null)}>Cancelar</button>
              {error && <small role="alert">{error}</small>}
            </form>
          ) : (
            <button className="ghost-button full-button" onClick={() => openEditor('grade', grade)}>Editar promedio NEM</button>
          )}
          {simulation.nemGrade !== null && <button className="school-text-button" onClick={() => { setEditor(null); setSimulation((current) => ({ ...current, nemGrade: null })); }}>Usar promedios anuales</button>}
        </div>
      </div>

      <PaesAttempts attempts={attempts} included={included} stats={summary.stats} scenario={activeScenario}
        onScenario={setScenario} onChange={saveAttempts} />

      <div className="cutoff-section">
        <div className="section-title-row">
          <div><h3>Admisión {year}</h3><p>{year === 2027
            ? 'Proyecta tu puntaje con las ponderaciones de la oferta 2027. Los cortes se publican después de la selección.'
            : 'Compara tu proyección con el corte del año seleccionado. Las ponderaciones pueden variar entre procesos.'}</p></div>
        </div>
        <div className="cutoff-filters">
          <div className="search-field">
            <Search size={15} aria-hidden="true" /><input type="search" aria-label="Carrera o palabra clave" placeholder="Buscar carrera o palabra clave" value={search} onChange={(event) => setSearch(event.target.value)} />
          </div>
          <select aria-label="Universidad" value={selectedUniversity} onChange={(event) => setSelectedUniversity(event.target.value)}>
            <option value="">Todas las universidades</option>
            {universities.map((university) => <option key={university}>{university}</option>)}
          </select>
          <select aria-label="Año de comparación" value={year} onChange={(event) => setYear(Number(event.target.value) as ComparisonYear)}>
            {comparisonYears.map((option) => <option key={option} value={option}>{option}</option>)}
          </select>
        </div>
        {scenarioLabel && <p className="paes-active-scenario">Escenario aplicado · {scenarioLabel}</p>}
        {filtered.length ? (
          <div className="cutoff-scroll" role="region" aria-label="Puntajes de corte" tabIndex={0}><div className="cutoff-table">
            <div className="cutoff-row cutoff-header"><span>Universidad / carrera</span><span>Corte {year}</span><span>Tu puntaje</span><span>Diferencia</span></div>
            {filtered.map((item) => {
              const id = year === 2027 ? `${programId(item)}|2027` : programId(item);
              const baseWeights = defaultWeights(item, year);
              const personalWeights = customWeights[id];
              const admission = year === 2027 ? item.admision2027 : undefined;
              const combinedElective = admission?.electivaHistoriaOCiencias === true;
              const chosenWeights = personalWeights ?? baseWeights;
              const weights = combinedElective ? { ...chosenWeights, ciencias: 0, historia: 0 } : chosenWeights;
              const total = weightFields.reduce((sum, { key }) => sum + (weights[key] ?? 0), 0);
              const complete = weightFields.every(({ key }) => weights[key] !== null);
              const validTotal = Math.abs(total - 100) < 0.000001;
              const predicted = weightedScore(weights, scores, nemScore, simulation.scores.ranking);
              const worst = included.length ? weightedScore(weights, summary.scores.worst, nemScore, simulation.scores.ranking) : null;
              const best = included.length ? weightedScore(weights, summary.scores.best, nemScore, simulation.scores.ranking) : null;
              const cutoff = getCutoff(item, year);
              const difference = predicted === null || !cutoff ? null : Math.round((predicted - cutoff.puntaje) * 100) / 100;
              const editing = weightEditor === id;
              const showingAdmission = openAdmission === id;
              const showingChart = chartProgram === id;
              const count = year === 2027 ? admission?.vacantes != null && `${admission.vacantes} vacantes regulares` : admissionCount(item.resultados?.[year]);
              const m2Requirement = year === 2027 ? admission?.exigeM2 && 'Exige M2'
                : item.exigeM2 ? 'Exige M2' : item.exigeM2 === undefined && (item.ponderaciones.m2 ?? 0) > 0 ? 'M2 ponderada' : '';
              const requirements = [m2Requirement, combinedElective && 'Historia o Ciencias', year !== 2027 && item.exigePruebaEspecial && 'Prueba especial'].filter(Boolean);
              const codigo = year === 2027 ? admission?.codigoDemre : item.codigoDemre;
              return (
                <div className="cutoff-row" key={id}>
                  <div>
                    <strong>{item.carrera}</strong>
                    <small>{[item.universidad, item.sede, item.facultad, codigo && 'DEMRE ' + codigo].filter(Boolean).join(' · ')}</small>
                    {requirements.length > 0 && <small className="paes-requirements">{requirements.join(' · ')}</small>}
                    {admission?.nota && <small>{admission.nota}</small>}
                    {year === 2027 && item.referenciaPdf && <span className="paes-reference-badge">Referencia externa (no oficial)</span>}
                    <div className="paes-program-actions">
                      {(year === 2027 || item.resultados || item.fuenteRequisitos) &&
                        <button type="button" className="school-text-button paes-program-details" aria-expanded={showingAdmission} onClick={() => setOpenAdmission(showingAdmission ? null : id)}>
                          {year !== 2027 && item.sigla === 'UC' ? 'Ver tendencia 2023–2026' : 'Datos de admisión'}
                        </button>}
                      <button type="button" className="school-text-button paes-program-details" aria-expanded={editing} onClick={() => setWeightEditor(editing ? null : id)}>
                        Simular otras ponderaciones
                      </button>
                      <button type="button" className="school-text-button paes-program-details" aria-expanded={showingChart} onClick={() => setChartProgram(showingChart ? null : id)}>
                        Evolución del ponderado
                      </button>
                    </div>
                  </div>
                  <div>
                    {cutoff?.fuente
                      ? <a href={cutoff.fuente} target="_blank" rel="noreferrer"><strong>{formatGrade(cutoff.puntaje)}</strong></a>
                      : <strong>{cutoff ? formatGrade(cutoff.puntaje) : year === 2027 ? 'Por publicar' : 'Sin dato'}</strong>}
                    {cutoff?.metrica && <small>{cutoff.metrica}</small>}
                    {cutoff?.externa && <span className="paes-reference-badge">Referencia externa (no oficial)</span>}
                    {count && <small>{count}</small>}
                    {admission?.puntajeMinimoPostulacion != null && <small>Mínimo ponderado · {admission.puntajeMinimoPostulacion}</small>}
                  </div>
                  <div>
                    <strong>{formatGrade(predicted)}</strong>
                    {personalWeights && predicted !== null && <small>Ponderaciones personales</small>}
                    {year === 2027 && !personalWeights && !complete && <small>Ponderaciones sin confirmar o parciales</small>}
                    {year !== 2027 && !personalWeights && item.ponderacionesExternas && <span className="paes-reference-badge">Referencia externa (no oficial)</span>}
                    {activeScenario && predicted === null && <small>Proyección incompleta</small>}
                    {worst !== null && best !== null && <small>Rango ponderado · {formatPaesScore(worst)}–{formatPaesScore(best)}</small>}
                  </div>
                  <span className={difference === null || difference === 0 ? '' : difference < 0 ? 'cutoff-short' : 'cutoff-over'}>
                    {difference === null ? '—' : formatDifference(difference)}
                  </span>
                  {showingAdmission && (year === 2027 ? <Admission2027Details item={item} weights={baseWeights} /> : <AdmissionDetails item={item} year={year} />)}
                  {showingChart && <section className="paes-weighted-evolution">
                    <h4>Evolución del ponderado en {item.carrera}</h4>
                    <p className="paes-muted">Usa el NEM, el Ranking y las ponderaciones actuales para cada ensayo incluido. Si la carrera pondera Ciencias o Historia como electiva, se usa el mayor puntaje disponible.</p>
                    <PaesChart label={`Evolución del ponderado en ${item.carrera}`} attempts={included} series={[{
                      label: 'Puntaje ponderado', color: 'var(--accent)', values: included.map((attempt) => {
                        const attemptScores: TestScores = {};
                        for (const { key } of paesTests) {
                          const value = getAttemptScore(attempt, key);
                          if (value !== null) attemptScores[key] = value;
                        }
                        return weightedScore(weights, attemptScores, nemScore, simulation.scores.ranking);
                      }),
                    }]} emptyMessage="Para ver la evolución, incluye un ensayo con los puntajes requeridos y revisa el NEM y las ponderaciones de la carrera." />
                  </section>}
                  {editing && <div className="paes-weight-editor">
                    <p>Completa los porcentajes hasta sumar 100 %. Usa 0 para factores que no aplican.</p>
                    {year !== 2027 && item.exigePruebaEspecial && <p>Esta proyección usa los factores ingresados. La carrera también exige una prueba especial.</p>}
                    <div className="paes-weight-fields">
                      {weightFields.filter(({ key }) => !combinedElective || (key !== 'ciencias' && key !== 'historia')).map(({ key, label }) => (
                        <label key={key}>{label}
                          <input type="number" min="0" max="100" step="any" placeholder="Sin dato" value={weights[key] ?? ''} onChange={(event) => {
                            const input = event.target;
                            const value = input.value === '' ? null : input.valueAsNumber;
                            if (value !== null && (!Number.isFinite(value) || value < 0 || value > 100)) return;
                            setCustomWeights((current) => ({ ...current, [id]: { ...(current[id] ?? weights), [key]: value } }));
                          }} />
                        </label>
                      ))}
                    </div>
                    <div className="paes-weight-actions">
                      <strong aria-live="polite">
                        Total {formatGrade(total)} % {!complete ? '· Faltan porcentajes' : !validTotal && '· Debe sumar 100 %'}
                      </strong>
                      {customWeights[id]
                        ? <button type="button" className="school-text-button danger-button" onClick={() => {
                          setCustomWeights((current) => {
                            const next = { ...current };
                            delete next[id];
                            return next;
                          });
                        }}>Restablecer ponderaciones</button>
                        : year === 2027
                          ? admission?.fuenteUrl && <a href={admission.fuenteUrl} target="_blank" rel="noreferrer">Fuente oficial de la oferta</a>
                          : item.ponderacionesExternas
                          ? <a href={item.ponderacionesExternas.fuente} target="_blank" rel="noreferrer">Ponderaciones externas de {item.ponderacionesExternas.anio}</a>
                          : item.fuente?.split(' | ').map((source, index) => <a key={source} href={source} target="_blank" rel="noreferrer">Fuente{index > 0 ? ' adicional' : ''}</a>)}
                    </div>
                  </div>}
                </div>
              );
            })}
          </div></div>
        ) : <div className="paes-career-empty" role="status">
          <Search size={20} aria-hidden="true" />
          <strong>{hasCareerFilters ? 'Sin resultados' : 'Busca una carrera'}</strong>
          <p>{hasCareerFilters ? 'Prueba con otra palabra clave o cambia la universidad.' : 'Escribe el nombre de una carrera, una palabra clave o elige una universidad.'}</p>
        </div>}
      </div>
    </div>
  );
}
