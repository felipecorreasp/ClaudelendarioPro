import { Calculator, ChevronDown, CircleHelp, Plus, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { PaesSimulator } from '@/components/PaesSimulator';
import { GradeImportActions } from '@/components/GradeImportDialog';
import { SchoolGradeSheet } from '@/components/SchoolGradeSheet';
import { importedSchoolYears, legacySchoolSemesterTotals } from '@/data/mockData';
import {
  formatGrade, getNem, levels, mean, parseGrade, periodAverage, periodLabels,
  recommendGradeRemovals, recordedOrCalculatedAverage, removableCount, semesterBreakdown, semesters,
} from '@/lib/schoolGrades';
import type { Level, Period, SchoolYear, Subject } from '@/lib/schoolGrades';
import { readStoredValue, writeStoredValue } from '@/lib/storage';
import { mergeSchoolImport } from '@/lib/mergeGradeImport';

const storageKey = 'claudelendario-school-grades-excel-v1';
const periods: Period[] = [...semesters, 'annual'];

function loadSchoolYears() {
  const years = readStoredValue<typeof importedSchoolYears | null>(storageKey, null) ?? structuredClone(importedSchoolYears);
  for (const level of levels) {
    const year = years[level];
    if (year.workbookLayoutApplied) continue;
    const original = importedSchoolYears[level];
    for (const semester of semesters) {
      let matched = false;
      const count = year.informativeCounts?.[semester] ?? original.informativeCounts?.[semester] ?? 3;
      for (const subject of year.subjects) {
        if (subject.informativeGroups?.[semester]?.some(Boolean) || subject.evaluationNames?.[semester]?.some(Boolean)) continue;
        const source = original.subjects.find(({ name }) => name === subject.name);
        const groups = source?.informativeGroups?.[semester];
        if (!source || !groups) continue;

        const grades = subject[semester];
        const expected = source[semester];
        const copiedTotal = level === 'IV° Medio' ? legacySchoolSemesterTotals[subject.name]?.[semester] : undefined;
        const sameGrades = expected.every((grade, index) => grades[index] === grade);
        const includesCopiedTotal = copiedTotal !== undefined && grades.length === expected.length + 1 && grades[grades.length - 1] === copiedTotal;
        if (!groups.length && !includesCopiedTotal) continue;
        if (!sameGrades || (grades.length !== expected.length && !includesCopiedTotal)) continue;

        if (includesCopiedTotal) {
          subject[semester] = grades.slice(0, -1);
          if (subject.evaluationNames?.[semester]) subject.evaluationNames[semester] = subject.evaluationNames[semester]?.slice(0, -1);
        }
        subject.informativeGroups = { ...subject.informativeGroups, [semester]: groups.map((group) => group <= count ? group : 0) };
        matched = true;
      }
      if (matched) {
        year.informativeCounts = { ...year.informativeCounts, [semester]: count };
        year.informativeWidths ??= {};
        year.informativeWidths[semester] ??= original.informativeWidths?.[semester];
      }
    }
    year.workbookLayoutApplied = true;
  }
  return years;
}

export function SchoolGrades() {
  const [years, setYears] = useState(loadSchoolYears);
  const [tab, setTab] = useState<'grades' | 'paes'>('grades');
  const [period, setPeriod] = useState<Period>('firstSemester');
  const [level, setLevel] = useState<Level>('III° Medio');
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [settings, setSettings] = useState<number | null>(null);
  const [addingSubject, setAddingSubject] = useState(false);

  useEffect(() => {
    writeStoredValue(storageKey, years);
  }, [years]);

  const year = years[level];
  const { subjects } = year;
  const annualAverages = levels.map((option) => recordedOrCalculatedAverage(years[option]));
  const nem = getNem(annualAverages);
  const annualCount = annualAverages.filter((grade) => grade !== null).length;
  const average = periodAverage(subjects, period);
  const recorded = period === 'annual' ? year.recordedAverage : undefined;
  const annualTrend = period === 'annual' && average === null
    ? mean(semesters.flatMap((semester) => {
      const result = periodAverage(subjects, semester);
      return result === null ? [] : [result];
    }))
    : null;
  const activeSemesters = period === 'annual' ? semesters : [period];
  const removals = year.removedGrades?.filter((item) => period === 'annual' || period === item.semester) ?? [];

  const changeYear = (update: (year: SchoolYear) => SchoolYear) => {
    setYears((current) => ({ ...current, [level]: update(current[level]) }));
  };

  const updateSubject = (index: number, update: (subject: Subject) => Subject) => {
    changeYear((current) => ({
      ...current, subjects: current.subjects.map((subject, position) => index === position ? update(subject) : subject),
    }));
  };

  const resetEditors = () => {
    setSettings(null);
    setAddingSubject(false);
  };

  return (
    <div className="academic-content">
      <div className="academic-tabs">
        <button aria-pressed={tab === 'grades'} className={tab === 'grades' ? 'academic-tab-active' : ''} onClick={() => { resetEditors(); setTab('grades'); }}>Notas</button>
        <button aria-pressed={tab === 'paes'} className={tab === 'paes' ? 'academic-tab-active' : ''} onClick={() => { resetEditors(); setTab('paes'); }}>PAES & NEM</button>
      </div>
      {tab === 'paes' ? <PaesSimulator annualAverages={annualAverages} /> : (
        <>
          <GradeImportActions kind="school" defaults={{ level, schoolPeriod: period === 'annual' ? 'firstSemester' : period, universityPeriod: '' }}
            onImport={(rows, mode) => {
              const imported = rows.filter((row) => row.kind === 'school');
              if (!imported.length) return;
              const next = mergeSchoolImport(years, imported, mode);
              writeStoredValue(storageKey, next);
              setYears(next);
              resetEditors();
              setLevel(imported[0].level);
              setPeriod(imported[0].period);
            }} />
          <div className="academic-controls">
            <div className="segmented-control">
              {periods.map((option) => (
                <button key={option} aria-pressed={period === option} className={period === option ? 'segment-active' : ''} onClick={() => { resetEditors(); setPeriod(option); }}>
                  {periodLabels[option]}
                </button>
              ))}
            </div>
            <label className="select-control">
              Nivel
              <select value={level} onChange={(event) => { resetEditors(); setLevel(event.target.value as Level); }}>
                {levels.map((option) => <option key={option}>{option}</option>)}
              </select>
              <ChevronDown size={14} aria-hidden="true" />
            </label>
          </div>

          <div className="grades-summary">
            <div aria-live="polite">
              <span>{period === 'annual' ? annualTrend === null ? 'Promedio anual calculado' : 'Tendencia anual' : periodLabels[period]}</span>
              <strong>{formatGrade(average ?? annualTrend)}</strong>
              {annualTrend !== null && <small>Con el semestre que tiene notas</small>}
              {recorded !== undefined && <small>Promedio anual registrado {formatGrade(recorded)}</small>}
              {average === null && annualTrend === null && <small>Sin notas para el cálculo</small>}
            </div>
            <div><span>Asignaturas</span><strong>{subjects.length}</strong>
              <small>{subjects.filter((subject) => activeSemesters.some((semester) => subject[semester].length)).length} con notas en este período</small>
            </div>
            <div><span>NEM estimado</span><strong>{formatGrade(nem)}</strong><small>{annualCount} de 4 niveles con promedio anual</small></div>
            <button onClick={() => setAssistantOpen(!assistantOpen)} aria-expanded={assistantOpen}>
              <Sparkles size={17} /><span>Asistente para borrar notas</span>
            </button>
          </div>
          {assistantOpen && <DeleteAssistant key={level + period} subjects={subjects} period={period} />}

          <div className="grades-card">
            <div className="card-title-row">
              <div><h3>Mis asignaturas</h3><p>Notas y ponderaciones de {level}</p></div>
              <button className="ghost-button" aria-expanded={addingSubject} onClick={() => setAddingSubject(!addingSubject)}>
                <Plus size={15} /> Asignatura
              </button>
            </div>
            {addingSubject && <AddSubjectForm subjects={subjects} onSave={(name) => {
              changeYear((current) => ({
                ...current,
                subjects: [...current.subjects, { name, teacher: '', color: '#b7d7f5', weight: 1, firstSemester: [], secondSemester: [] }],
              }));
              setAddingSubject(false);
            }} />}
            {period === 'annual' && <AnnualAverageForm key={level} value={year.recordedAverage} onSave={(value) => {
              changeYear((current) => ({ ...current, recordedAverage: value }));
            }} />}

            <SchoolGradeSheet key={level + period} year={year} period={period} onChange={changeYear}
              onSettings={(index) => setSettings(settings === index ? null : index)} />
            {settings !== null && subjects[settings] && <SubjectSettings key={settings} subject={subjects[settings]}
              areas={subjects.flatMap((item) => item.area ? [item.area] : [])} onSave={(weight, area) => {
                updateSubject(settings, (current) => ({ ...current, weight, area }));
                setSettings(null);
              }} onClose={() => setSettings(null)} />}
            {removals.length > 0 && (
              <details className="school-calculation">
                <summary>Notas eliminadas registradas ({removals.length})</summary>
                <p>Estas notas quedaron fuera de los promedios y de la simulación.</p>
                <ul>{removals.map(({ subject, semester, grade, evaluation }, index) => (
                  <li key={index}>{subject}{evaluation && ' · ' + evaluation} · {formatGrade(grade)} · {periodLabels[semester]}</li>
                ))}</ul>
              </details>
            )}
            <details className="school-calculation">
              <summary><Calculator size={15} /> Ver cálculo</summary>
              <p>Las asignaturas independientes aportan según su peso. Todas las notas de un área se promedian juntas y el área cuenta una vez, con peso 1.</p>
              {period === 'annual' && <p>El promedio anual calculado da el mismo peso a los dos semestres.</p>}
              {activeSemesters.map((semester) => {
                const breakdown = semesterBreakdown(subjects, semester);
                return <div key={semester}>
                  <strong>{periodLabels[semester]} · {formatGrade(periodAverage(subjects, semester))}</strong>
                  {breakdown.length > 0 && <ul>{breakdown.map((unit, index) => <li key={index}>{unit.name} · {formatGrade(unit.average)} · peso {unit.weight.toLocaleString('es-CL')}</li>)}</ul>}
                </div>;
              })}
            </details>
            <div className="weight-note"><CircleHelp size={15} /> Usa «Peso o área» para agrupar asignaturas. Cada área aporta un único promedio semestral.</div>
          </div>
        </>
      )}
    </div>
  );
}

function AddSubjectForm({ subjects, onSave }: { subjects: Subject[]; onSave: (name: string) => void }) {
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  return (
    <form className="school-inline-form" onSubmit={(event) => {
      event.preventDefault();
      const trimmed = name.trim();
      if (!trimmed || subjects.some((subject) => subject.name.toLocaleLowerCase('es-CL') === trimmed.toLocaleLowerCase('es-CL'))) {
        setError('Escribe un nombre distinto de las asignaturas ya cargadas.');
        return;
      }
      onSave(trimmed);
    }}>
      <label>Nombre de la asignatura<input required value={name} onChange={(event) => { setName(event.target.value); setError(''); }} /></label>
      <button className="primary-button" type="submit">Agregar</button>
      {error && <small role="alert">{error}</small>}
    </form>
  );
}

function SubjectSettings({ subject, areas, onSave, onClose }: {
  subject: Subject; areas: string[]; onSave: (weight: number, area?: string) => void; onClose: () => void;
}) {
  const [area, setArea] = useState(subject.area ?? '');
  const [weight, setWeight] = useState(String(subject.weight));
  return (
    <form className="school-inline-form" onSubmit={(event) => {
      event.preventDefault();
      onSave(area.trim() ? subject.weight : Number(weight), area.trim() || undefined);
    }}>
      <label>Peso individual<input type="number" min="0.01" step="0.01" required disabled={Boolean(area.trim())} value={weight} onChange={(event) => setWeight(event.target.value)} /></label>
      <label>Área agrupada<input list="school-area-options" autoFocus value={area} onChange={(event) => setArea(event.target.value)} placeholder="Sin área" /></label>
      <datalist id="school-area-options">{[...new Set(areas)].map((name) => <option key={name} value={name} />)}</datalist>
      <button className="primary-button" type="submit">Guardar</button>
      <button className="ghost-button" type="button" onClick={onClose}>Cancelar</button>
    </form>
  );
}

function GradeForm({ label, initialValue, onSave, onRemove, onClose }: {
  label: string; initialValue: string; onSave: (grade: number) => void; onRemove?: () => void; onClose: () => void;
}) {
  const [value, setValue] = useState(initialValue);
  const [error, setError] = useState(false);
  return (
    <form className="school-inline-form" onSubmit={(event) => {
      event.preventDefault();
      const grade = parseGrade(value);
      if (grade === null) setError(true);
      else onSave(grade);
    }}>
      <label>{label}<input aria-label="Nota" inputMode="decimal" required value={value} onChange={(event) => { setValue(event.target.value); setError(false); }} /></label>
      <button className="primary-button" type="submit">Guardar</button>
      {onRemove && <button className="delete-button" type="button" onClick={onRemove}>Eliminar nota</button>}
      <button className="ghost-button" type="button" onClick={onClose}>Cancelar</button>
      {error && <small role="alert">Ingresa una nota de 1,00 a 7,00 con hasta dos decimales.</small>}
    </form>
  );
}

function AnnualAverageForm({ value, onSave }: { value?: number; onSave: (value?: number) => void }) {
  const [editing, setEditing] = useState(false);
  return (
    <div className="school-annual">
      <div><strong>Promedio anual registrado</strong><small>{value == null ? 'PAES usa el promedio anual calculado.' : formatGrade(value) + ' · Se usa para el NEM.'}</small></div>
      {!editing ? <button className="ghost-button" onClick={() => setEditing(true)}>{value == null ? 'Registrar promedio' : 'Editar promedio'}</button>
        : <GradeForm label="Promedio anual" initialValue={value == null ? '' : String(value)}
            onSave={(grade) => { onSave(grade); setEditing(false); }} onRemove={value == null ? undefined : () => { onSave(); setEditing(false); }}
            onClose={() => setEditing(false)} />}
    </div>
  );
}

function DeleteAssistant({ subjects, period }: { subjects: Subject[]; period: Period }) {
  const [count, setCount] = useState('1');
  const maximum = removableCount(subjects, period);
  const result = recommendGradeRemovals(subjects, period, Math.min(Number(count) || 0, maximum));
  const current = periodAverage(subjects, period);

  return (
    <div className="assistant-card school-assistant">
      <div className="assistant-heading">
        <div className="assistant-icon"><Sparkles size={17} /></div>
        <div><strong>Asistente para borrar notas</strong><p>Conserva al menos una nota por asignatura y semestre.</p></div>
        <span className="assistant-average">Promedio actual {formatGrade(current)}</span>
      </div>
      {result && maximum > 0 ? (
        <>
          <label className="school-inline-form">Máximo de notas a borrar
            <input type="number" min="0" max={maximum} step="1" value={count} onChange={(event) => setCount(event.target.value === '' ? '' : String(Math.min(maximum, Math.max(0, Math.trunc(Number(event.target.value))))))} />
          </label>
          {result.removals.length ? (
            <>
              <p aria-live="polite">Promedio simulado <strong>{formatGrade(result.average)}</strong> · Mejora de {formatGrade(result.average - (current ?? 0))}</p>
              <div className="assistant-scenarios">
                {result.removals.map((grade) => (
                  <div key={grade.subject + grade.semester + grade.index}>
                    <strong>{grade.subject} · Nota {grade.index + 1} ({formatGrade(grade.grade)})</strong>
                    <span className="assistant-average">{periodLabels[grade.semester]}</span>
                  </div>
                ))}
              </div>
            </>
          ) : <p aria-live="polite">{Number(count) > 0 ? 'Borrar notas dentro de este límite no mejora el promedio.' : 'Indica cuántas notas puedes borrar.'}</p>}
          <p className="assistant-disclaimer">La simulación conserva todas las notas registradas.</p>
        </>
      ) : <p>{current === null ? 'Aún faltan notas para calcular el promedio de este período.' : 'Agrega más de una nota a una asignatura para simular una eliminación.'}</p>}
    </div>
  );
}
