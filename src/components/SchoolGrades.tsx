import { Calculator, ChevronDown, CircleHelp, Plus, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { PaesSimulator } from '@/components/PaesSimulator';
import { GradeImportActions } from '@/components/GradeImportDialog';
import { SchoolGradeSheet } from '@/components/school/SchoolGradeSheet';
import { SchoolSchedule } from '@/components/school/SchoolSchedule';
import { courseTimetablesKey, initialSchoolSchedule, loadCourseTimetables, loadPreviousSchoolSchedule } from '@/components/calendar/schoolTimetable';
import type { CourseTimetables } from '@/components/calendar/schoolTimetable';
import { importedSchoolYears, legacySchoolSemesterTotals } from '@/data/mockData';
import {
  formatGrade, formatSemesterGrade, getNem, levels, mean, nemLevels, parseGrade, periodAverage, periodLabels,
  recommendGradeRemovals, recordedOrCalculatedAverage, removableCount, semesterBreakdown, semesters,
  schoolAreaKey,
} from '@/lib/schoolGrades';
import type { Level, Period, SchoolYear, Subject } from '@/lib/schoolGrades';
import { readStoredValue, writeStoredValue } from '@/lib/storage';
import { mergeSchoolImport } from '@/lib/mergeGradeImport';
import type { SchoolYears } from '@/lib/mergeGradeImport';
import './school/schoolGrades.css';

const legacyStorageKey = 'claudelendario-school-grades-excel-v1';
const storageKey = 'claudelendario-school-courses-v1';
const selectionKey = 'claudelendario-school-selected-course-v1';
const periods: Period[] = [...semesters, 'annual'];

type SchoolCourse = {
  id: string;
  name: string;
  calendarYear?: number;
  level?: Level;
  grades: SchoolYear;
};

const courseLabel = ({ name, calendarYear }: SchoolCourse) => calendarYear ? `${name} · ${calendarYear}` : name;

function loadSchoolYears() {
  const years = readStoredValue<typeof importedSchoolYears | null>(legacyStorageKey, null) ?? structuredClone(importedSchoolYears);
  for (const level of levels) {
    const year = years[level] ?? (years[level] = structuredClone(importedSchoolYears[level]));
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

function loadCourses(): SchoolCourse[] {
  const stored = readStoredValue<SchoolCourse[] | null>(storageKey, null);
  if (Array.isArray(stored)) return stored;
  const years = loadSchoolYears();
  return levels.map((level) => ({ id: level, name: level, level, grades: years[level] }));
}

export type SchoolView = 'grades' | 'paes' | 'schedule';

export function SchoolGrades({ view, onViewChange }: {
  view?: SchoolView;
  onViewChange?: (view: SchoolView) => void;
} = {}) {
  const [courses, setCourses] = useState(loadCourses);
  const [selectedTab, setSelectedTab] = useState<SchoolView>('grades');
  const tab = view ?? selectedTab;
  const [timetables, setTimetables] = useState(loadCourseTimetables);
  const [previousSchedule] = useState(loadPreviousSchoolSchedule);
  const [period, setPeriod] = useState<Period>('firstSemester');
  const [selectedId, setSelectedId] = useState(() => readStoredValue(selectionKey, 'III° Medio'));
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [settings, setSettings] = useState<number | null>(null);
  const [addingSubject, setAddingSubject] = useState(false);
  const [addingCourse, setAddingCourse] = useState(false);

  const course = courses.find(({ id }) => id === selectedId) ?? courses[0];
  const year = course?.grades;
  const { subjects = [] } = year ?? {};
  const coursesByYear = [...courses].sort((a, b) => (b.calendarYear ?? 0) - (a.calendarYear ?? 0));
  const annualAverages = nemLevels.map((level) => coursesByYear
    .filter((item) => item.level === level)
    .map(({ grades }) => recordedOrCalculatedAverage(grades))
    .find((average) => average !== null) ?? null);

  useEffect(() => {
    writeStoredValue(storageKey, courses);
  }, [courses]);

  useEffect(() => {
    writeStoredValue(selectionKey, selectedId);
  }, [selectedId]);

  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === courseTimetablesKey || event.key === null) setTimetables(loadCourseTimetables());
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  const updateTimetables = (update: (current: CourseTimetables) => CourseTimetables) => {
    const next = update(loadCourseTimetables());
    writeStoredValue(courseTimetablesKey, next);
    setTimetables(next);
  };

  const nem = getNem(annualAverages);
  const annualCount = annualAverages.filter((grade) => grade !== null).length;
  const average = periodAverage(subjects, period);
  const recorded = period === 'annual' ? year?.recordedAverage : undefined;
  const annualTrend = period === 'annual' && average === null
    ? mean(semesters.flatMap((semester) => {
      const result = periodAverage(subjects, semester);
      return result === null ? [] : [result];
    }))
    : null;
  const activeSemesters = period === 'annual' ? semesters : [period];
  const subjectUnitKey = (subject: Subject) => subject.area
    ? 'area:' + schoolAreaKey(subject.area)
    : 'subject:' + subject.name;
  const subjectCount = new Set(subjects.map(subjectUnitKey)).size;
  const activeSubjectCount = new Set(subjects
    .filter((subject) => activeSemesters.some((semester) => subject[semester].length > 0))
    .map(subjectUnitKey)).size;
  const removals = year?.removedGrades?.filter((item) => period === 'annual' || period === item.semester) ?? [];

  const changeYear = (update: (year: SchoolYear) => SchoolYear) => {
    setCourses((current) => current.map((item) => item.id === course?.id ? { ...item, grades: update(item.grades) } : item));
  };

  const updateSubject = (index: number, update: (subject: Subject) => Subject) => {
    changeYear((current) => ({
      ...current, subjects: current.subjects.map((subject, position) => index === position ? update(subject) : subject),
    }));
  };

  const resetEditors = () => {
    setSettings(null);
    setAddingSubject(false);
    setAddingCourse(false);
  };

  const changeTab = (next: SchoolView) => {
    resetEditors();
    if (onViewChange) onViewChange(next);
    else setSelectedTab(next);
  };

  const selectCourse = (id: string) => {
    resetEditors();
    setSelectedId(id);
  };

  const isCurrentCourse = Boolean(course && timetables.currentCourseId === course.id);
  const activeCourse = courses.find(({ id }) => id === timetables.currentCourseId);

  return (
    <div className="academic-content school-grades">
      {(!view || tab !== 'paes') && <div className="academic-tabs">
        <button aria-pressed={tab === 'grades'} className={tab === 'grades' ? 'academic-tab-active' : ''} onClick={() => changeTab('grades')}>Notas</button>
        {!view && <button aria-pressed={tab === 'paes'} className={tab === 'paes' ? 'academic-tab-active' : ''} onClick={() => changeTab('paes')}>PAES & NEM</button>}
        <button aria-pressed={tab === 'schedule'} className={tab === 'schedule' ? 'academic-tab-active' : ''} onClick={() => changeTab('schedule')}>Horario escolar</button>
      </div>}
      {tab === 'paes' ? <PaesSimulator annualAverages={annualAverages} /> : tab === 'schedule' ? (
        course ? <>
          <div className="school-schedule-course">
            <label className="select-control">Curso
              <select value={course.id} onChange={(event) => selectCourse(event.target.value)}>
                {courses.map((item) => <option key={item.id} value={item.id}>{courseLabel(item)}</option>)}
              </select>
            </label>
            <button type="button" className={isCurrentCourse ? 'ghost-button' : 'primary-button'} onClick={() => updateTimetables((current) => ({
              ...current,
              currentCourseId: current.currentCourseId === course.id ? null : course.id,
            }))}>{isCurrentCourse ? 'Quitar como curso actual' : 'Marcar como curso actual'}</button>
            {previousSchedule && !timetables.importedPrevious && !timetables.byCourse[course.id] && (
              <button type="button" className="ghost-button" onClick={() => updateTimetables((current) =>
                current.importedPrevious || current.byCourse[course.id] ? current : {
                  ...current, importedPrevious: true, byCourse: { ...current.byCourse, [course.id]: previousSchedule },
                }
              )}>Asignar el horario anterior a este curso</button>
            )}
            <small role="status">{activeCourse
              ? 'En Calendario: ' + courseLabel(activeCourse)
              : 'Marca un curso como actual para mostrar su horario en Calendario.'}</small>
          </div>
          <SchoolSchedule key={course.id} schedule={timetables.byCourse[course.id] ?? initialSchoolSchedule}
            onChange={(update) => updateTimetables((current) => ({
              ...current, byCourse: { ...current.byCourse, [course.id]: update(current.byCourse[course.id] ?? initialSchoolSchedule) },
            }))} />
        </> : <p>Agrega un curso en Notas para definir su horario.</p>
      ) : (
        <>
          <GradeImportActions kind="school" defaults={{ level: course?.level ?? 'III° Medio', schoolPeriod: period === 'annual' ? 'firstSemester' : period, universityPeriod: '' }}
            onImport={(rows, mode) => {
              const imported = rows.filter((row) => row.kind === 'school');
              if (!imported.length) return;
              const targets = levels.map((level) => ({
                level,
                course: course?.level === level ? course : coursesByYear.find((item) => item.level === level),
              }));
              const existing = Object.fromEntries(targets.map(({ level, course }) => [level, course?.grades ?? { subjects: [] }])) as SchoolYears;
              const merged = mergeSchoolImport(existing, imported, mode);
              const importedLevels = new Set(imported.map(({ level }) => level));
              const updates = targets.flatMap(({ level, course }): SchoolCourse[] => {
                if (!importedLevels.has(level) && (mode === 'append' || !course)) return [];
                return [{ ...(course ?? { id: level, name: level, level }), grades: merged[level] }];
              });
              const byId = new Map(updates.map((item) => [item.id, item]));
              const existingIds = new Set(courses.map(({ id }) => id));
              setCourses([...courses.map((item) => byId.get(item.id) ?? item), ...updates.filter(({ id }) => !existingIds.has(id))]);
              selectCourse(targets.find(({ level }) => level === imported[0].level)?.course?.id ?? imported[0].level);
              setPeriod(imported[0].period);
            }} />
          <div className="academic-controls school-course-controls">
            {course && <div className="segmented-control">
              {periods.map((option) => (
                <button key={option} aria-pressed={period === option} className={period === option ? 'segment-active' : ''} onClick={() => { resetEditors(); setPeriod(option); }}>
                  {periodLabels[option]}
                </button>
              ))}
            </div>}
            <div className="school-course-actions">
              {course && <label className="select-control">
                Curso
                <select value={course.id} onChange={(event) => selectCourse(event.target.value)}>
                  {courses.map((item) => <option key={item.id} value={item.id}>{courseLabel(item)}</option>)}
                </select>
                <ChevronDown size={14} aria-hidden="true" />
              </label>}
              <button className="ghost-button" type="button" aria-expanded={addingCourse} onClick={() => setAddingCourse(!addingCourse)}>
                <Plus size={15} aria-hidden="true" /> Agregar curso
              </button>
              {course && <button className="delete-button" type="button" onClick={() => {
                if (!window.confirm(`¿Eliminar ${courseLabel(course)}? Se borrarán sus asignaturas, notas y horario.`)) return;
                updateTimetables((current) => {
                  const byCourse = { ...current.byCourse };
                  delete byCourse[course.id];
                  return { ...current, byCourse, currentCourseId: current.currentCourseId === course.id ? null : current.currentCourseId };
                });
                const remaining = courses.filter(({ id }) => id !== course.id);
                setCourses(remaining);
                selectCourse(remaining[0]?.id ?? '');
              }}>Eliminar curso</button>}
            </div>
          </div>
          {addingCourse && <AddCourseForm courses={courses} onClose={() => setAddingCourse(false)} onSave={(name, calendarYear) => {
            const id = crypto.randomUUID();
            const level = levels.find((item) => schoolAreaKey(item) === schoolAreaKey(name));
            setCourses((current) => [...current, { id, name, calendarYear, level, grades: { subjects: [] } }]);
            selectCourse(id);
            setPeriod('firstSemester');
          }} />}

          {course && year ? <>
          <div className="grades-summary">
            <div aria-live="polite">
              <span>{period === 'annual' ? annualTrend === null ? 'Promedio anual calculado' : 'Tendencia anual' : periodLabels[period]}</span>
              <strong>{formatGrade(average ?? annualTrend)}</strong>
              {annualTrend !== null && <small>Con el semestre que tiene notas</small>}
              {recorded !== undefined && <small>Promedio anual registrado {formatGrade(recorded)}</small>}
              {average === null && annualTrend === null && <small>Sin notas para el cálculo</small>}
            </div>
            <div><span>Asignaturas</span><strong>{subjectCount}</strong>
              <small>{activeSubjectCount} con notas en este período</small>
            </div>
            <div><span>NEM estimado</span><strong>{formatGrade(nem)}</strong><small>{annualCount} de 4 niveles con promedio anual</small></div>
            <button onClick={() => setAssistantOpen(!assistantOpen)} aria-expanded={assistantOpen}>
              <Sparkles size={17} /><span>Asistente para borrar notas</span>
            </button>
          </div>
          {assistantOpen && <DeleteAssistant key={course.id + period} subjects={subjects} period={period} />}

          <div className="grades-card" data-school-period={period}>
            <div className="card-title-row">
              <div><h3>Mis asignaturas</h3><p>Notas y ponderaciones de {courseLabel(course)}</p></div>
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
            {period === 'annual' && <AnnualAverageForm key={course.id} value={year.recordedAverage} onSave={(value) => {
              changeYear((current) => ({ ...current, recordedAverage: value }));
            }} />}

            <SchoolGradeSheet key={course.id + period} year={year} period={period} onChange={changeYear}
              onSettings={(index) => setSettings(settings === index ? null : index)} />
            {settings !== null && subjects[settings] && <SubjectSettings key={settings} subject={subjects[settings]}
              areas={subjects.flatMap((item) => item.area ? [item.area] : [])} onSave={(weight, area) => {
                updateSubject(settings, (current) => ({ ...current, weight, area }));
                setSettings(null);
              }} onDelete={() => {
                const subject = subjects[settings];
                if (!window.confirm(`¿Eliminar «${subject.name}»? Se borrarán sus notas de ambos semestres y su historial de notas eliminadas.`)) return;
                changeYear((current) => ({
                  ...current,
                  subjects: current.subjects.filter((_, index) => index !== settings),
                  removedGrades: current.removedGrades?.filter((item) => schoolAreaKey(item.subject) !== schoolAreaKey(subject.name)),
                }));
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
              <p>El promedio semestral de cada asignatura o área se redondea a un decimal a partir de sus notas.</p>
              {period === 'annual' && <p>El promedio anual de una asignatura o área usa los dos semestres ya redondeados.</p>}
              {activeSemesters.map((semester) => {
                const breakdown = semesterBreakdown(subjects, semester);
                return <div key={semester}>
                  <strong>{periodLabels[semester]} · {formatGrade(periodAverage(subjects, semester))}</strong>
                  {breakdown.length > 0 && <ul>{breakdown.map((unit, index) => <li key={index}>{unit.name} · {formatSemesterGrade(unit.average)} · peso {unit.weight.toLocaleString('es-CL')}</li>)}</ul>}
                </div>;
              })}
            </details>
            <details className="school-recorded-help">
              <summary className="weight-note"><CircleHelp size={15} aria-hidden="true" /> ¿Qué significa «Registrado»?</summary>
              <p>Es el promedio oficial que ingresaste o importaste de tu boletín. El valor principal se calcula con las notas de la planilla. Para el NEM se usa el promedio anual registrado del curso cuando está disponible.</p>
            </details>
          </div>
          </> : <p role="status">Todavía no hay cursos. Agrega uno para registrar tus notas.</p>}
        </>
      )}
    </div>
  );
}

function AddCourseForm({ courses, onClose, onSave }: {
  courses: SchoolCourse[]; onClose: () => void; onSave: (name: string, calendarYear: number) => void;
}) {
  const [name, setName] = useState('');
  const [calendarYear, setCalendarYear] = useState(String(new Date().getFullYear()));
  const [error, setError] = useState('');
  return (
    <form className="school-inline-form" onSubmit={(event) => {
      event.preventDefault();
      const trimmed = name.trim();
      const year = Number(calendarYear);
      if (!trimmed) {
        setError('Escribe el nombre del curso.');
      } else if (courses.some((course) => course.calendarYear === year && schoolAreaKey(course.name) === schoolAreaKey(trimmed))) {
        setError('Ya existe un curso con ese nombre y año.');
      } else {
        onSave(trimmed, year);
      }
    }}>
      <label>Nombre del curso<input autoFocus required value={name} placeholder="8° Básico" onChange={(event) => { setName(event.target.value); setError(''); }} /></label>
      <label>Año<input required type="number" min="1" max="9999" step="1" value={calendarYear} onChange={(event) => { setCalendarYear(event.target.value); setError(''); }} /></label>
      <button className="primary-button" type="submit">Crear curso</button>
      <button className="ghost-button" type="button" onClick={onClose}>Cancelar</button>
      {error && <small role="alert">{error}</small>}
    </form>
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

function SubjectSettings({ subject, areas, onSave, onDelete, onClose }: {
  subject: Subject; areas: string[]; onSave: (weight: number, area?: string) => void; onDelete: () => void; onClose: () => void;
}) {
  const [area, setArea] = useState(subject.area ?? '');
  const [weight, setWeight] = useState(String(subject.weight));
  return (
    <form className="school-inline-form" aria-label={`Ajustes de ${subject.name}`} onSubmit={(event) => {
      event.preventDefault();
      onSave(area.trim() ? subject.weight : Number(weight), area.trim() || undefined);
    }}>
      <label>Peso individual<input type="number" min="0.01" step="0.01" required disabled={Boolean(area.trim())} value={weight} onChange={(event) => setWeight(event.target.value)} /></label>
      <label>Área agrupada<input list="school-area-options" autoFocus value={area} onChange={(event) => setArea(event.target.value)} placeholder="Sin área" /></label>
      <datalist id="school-area-options">{[...new Set(areas)].map((name) => <option key={name} value={name} />)}</datalist>
      <button className="primary-button" type="submit">Guardar</button>
      {subject.area && <button className="ghost-button" type="button" onClick={() => onSave(subject.weight)}>Quitar del área</button>}
      <button className="delete-button" type="button" onClick={onDelete}>Eliminar asignatura</button>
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
        <div><strong>Asistente para borrar notas</strong><p>Conserva al menos una nota por asignatura o área y semestre.</p></div>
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
