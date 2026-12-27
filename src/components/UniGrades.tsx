import { Check, Clock3, MapPin, Plus, RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { SetStateAction } from 'react';
import { CurriculumMap } from '@/components/CurriculumMap';
import { GradeImportActions } from '@/components/GradeImportDialog';
import { UniversityAssessmentSheet } from '@/components/UniversityAssessmentSheet';
import { CourseGoal } from '@/components/university/CourseGoal';
import { ScheduleBuilder } from '@/components/ScheduleBuilder';
import type { SendSchedule } from '@/components/ScheduleBuilder';
import { curriculumCourses, universityCourses, universityWorkbook } from '@/data/mockData';
import { formatGrade } from '@/lib/schoolGrades';
import { readStoredValue, writeStoredValue } from '@/lib/storage';
import { mergeUniversityImport } from '@/lib/mergeGradeImport';
import type { UniversityGradeState } from '@/lib/mergeGradeImport';
import { seedUniversityDetails } from '@/lib/universityDetailDefaults';
import {
  assessmentWeight, courseProgress, normalizeUniversityGrade, semesterSummary,
  universityCourseRows, universitySemesters, validAssessmentWeight,
} from '@/lib/universityGrades';
import type { TrackedCourse, UniversityCourseRow } from '@/lib/universityGrades';
import type { CurriculumCourse, UniversityAssessment } from '@/types';

const curriculumKey = 'claudelendario-curriculum-excel-v1';
const gradesKey = 'claudelendario-university-grades-excel-v1';
const universityStateKey = 'claudelendario-university-state-v2';
const curriculumSeedIds = new Set(curriculumCourses.map((course) => course.id));
const importedIds = new Set(universityCourses.flatMap(({ curriculumId }) => curriculumId ? [curriculumId] : []));
const originalAssessmentIds = new Set(universityCourses.filter((course) => course.assessments.length).map(({ id }) => id));

function initialCurriculum() {
  const saved = readStoredValue<CurriculumCourse[] | null>(curriculumKey, null);
  if (saved) return saved;
  const previous = readStoredValue('claudelendario-curriculum', curriculumCourses);
  const originals = new Map(previous.map((row) => [row.id, row]));
  for (const row of curriculumCourses) {
    if (!importedIds.has(row.id)) continue;
    const old = originals.get(row.id);
    const imported = universityCourses.find((course) => course.curriculumId === row.id);
    originals.set(row.id, old ? {
      ...old,
      sigla: row.sigla,
      semester: row.semester,
      credits: row.credits,
      status: imported?.importedNote === undefined ? old.status : row.status,
      note: imported?.importedNote === undefined ? old.note : row.note,
    } : row);
  }
  return [...originals.values()];
}

function initialCourses() {
  const saved = readStoredValue<TrackedCourse[] | null>(gradesKey, null);
  if (saved) return saved;
  const previous = readStoredValue<TrackedCourse[]>('claudelendario-university-grades', []);
  const custom = previous.filter((row) =>
    !['example-MAT1001', 'example-FIS1000', 'example-ING1001'].includes(row.id)
    && !(row.curriculumId && importedIds.has(row.curriculumId))
  );
  return [...universityCourses, ...custom];
}

export type UniversityView = 'grades' | 'curriculum' | 'schedule';

export function UniGrades({ onSendSchedule, view }: { onSendSchedule: SendSchedule; view?: UniversityView }) {
  const [selectedTab, setTab] = useState<UniversityView>('grades');
  const tab = view ?? selectedTab;
  const [semester, setSemester] = useState(universitySemesters[0]);
  const [showAdd, setShowAdd] = useState(false);
  const [university, setUniversity] = useState(() => {
    const state = readStoredValue<UniversityGradeState | null>(universityStateKey, null) ?? {
      curriculum: initialCurriculum(), tracked: initialCourses(), showWorkbook: true,
    };
    return seedUniversityDetails({
      ...state,
      tracked: state.tracked.map((course) => !course.assessments.length && originalAssessmentIds.has(course.id)
        ? { ...course, hadAssessments: true }
        : course),
    });
  });
  const { curriculum, tracked, showWorkbook } = university;

  useEffect(() => { writeStoredValue(universityStateKey, university); }, [university]);
  const setCurriculum = (update: SetStateAction<CurriculumCourse[]>) => setUniversity((current) => ({
    ...current, curriculum: typeof update === 'function' ? update(current.curriculum) : update,
  }));
  const setTracked = (update: SetStateAction<TrackedCourse[]>) => setUniversity((current) => ({
    ...current, tracked: typeof update === 'function' ? update(current.tracked) : update,
  }));

  const rows = universityCourseRows(curriculum, tracked);
  const semesters = [...new Set([...universitySemesters, ...rows.map((row) => row.semester)])].sort();
  const courses = rows.filter((course) => course.semester === semester);
  const trackedIds = new Set(tracked.map((course) => course.id));
  const academicRows = rows.filter((row) =>
    !showWorkbook || !universityWorkbook[row.semester] || trackedIds.has(row.id) ||
    (row.curriculum && !curriculumSeedIds.has(row.curriculum.id))
  );
  const academicCourseIds = new Set(academicRows.flatMap((row) => row.curriculum ? [row.curriculum.id] : []));
  const summary = semesterSummary(academicRows, semester);
  const workbook = showWorkbook ? universityWorkbook[semester] : undefined;
  const linkedIds = new Set(tracked.map((course) => course.curriculumId));
  const unlinkedRows = curriculum.filter((course) => !linkedIds.has(course.id));

  const saveTrackedCourse = (
    row: UniversityCourseRow,
    assessments: UniversityAssessment[],
    target = row.curriculum,
  ) => {
    const course: TrackedCourse = {
      id: row.id,
      code: target?.sigla ?? row.code,
      name: target?.name ?? row.name,
      credits: target?.credits ?? row.credits,
      room: row.room,
      color: row.color,
      assessments,
      semester: target?.semester ?? row.semester,
      curriculumId: target?.id,
      importedNote: row.importedNote,
      roundToTenth: row.roundToTenth,
      bonus: row.bonus,
      planned: row.planned,
      hadAssessments: row.hadAssessments || row.assessments.length > 0,
    };
    setTracked((current) => current.some((item) => item.id === course.id)
      ? current.map((item) => item.id === course.id ? course : item)
      : [...current, course]);
  };

  const syncGrade = (row: CurriculumCourse, grade: number) => {
    setCurriculum((current) => current.map((course) => course.id === row.id
      ? { ...course, note: grade.toFixed(2) }
      : course));
  };

  return (
    <div className="academic-content uni-academic-content">
      {!view && <div className="academic-tabs">
        <button aria-pressed={tab === 'grades'} className={tab === 'grades' ? 'academic-tab-active' : ''} onClick={() => setTab('grades')}>Notas por semestre</button>
        <button aria-pressed={tab === 'curriculum'} className={tab === 'curriculum' ? 'academic-tab-active' : ''} onClick={() => { setTab('curriculum'); setShowAdd(false); }}>Malla & horarios</button>
        <button aria-pressed={tab === 'schedule'} className={tab === 'schedule' ? 'academic-tab-active' : ''} onClick={() => { setTab('schedule'); setShowAdd(false); }}>Generador de horarios</button>
      </div>}
      {tab === 'curriculum' ? <CurriculumMap courses={curriculum} academicCourseIds={academicCourseIds} onCoursesChange={setCurriculum} />
        : tab === 'schedule' ? <ScheduleBuilder curriculum={curriculum} onSend={onSendSchedule} /> : (
        <>
          <GradeImportActions kind="university" defaults={{ level: 'I° Medio', schoolPeriod: 'firstSemester', universityPeriod: semester }}
            onImport={(rows, mode) => {
              const imported = rows.filter((row) => row.kind === 'university');
              if (!imported.length) return;
              const next = mergeUniversityImport(university, imported, mode);
              writeStoredValue(universityStateKey, next);
              setUniversity(next);
              setSemester(imported[0].period);
              setShowAdd(false);
            }} />
          <div className="academic-controls uni-controls">
            <div className="semester-tabs" role="group" aria-label="Semestres">
              {semesters.map((term, index) => (
                <button key={term} aria-pressed={semester === term} className={semester === term ? 'semester-active' : ''}
                  onClick={() => { setSemester(term); setShowAdd(false); }}>
                  {index + 1} Sem <small>{term}</small>
                </button>
              ))}
            </div>
            <button className="ghost-button" aria-expanded={showAdd} onClick={() => setShowAdd(!showAdd)}><Plus size={15} />Agregar ramo</button>
          </div>

          <div className="uni-summary" aria-live="polite">
            <div><span>Créditos tomados</span><strong>{summary.takenCredits}</strong><small>en este semestre</small></div>
            <div><span>Promedio semestral</span><strong>{formatGrade(summary.semesterAverage)}</strong><small>tendencia ponderada por créditos</small></div>
            <div><span>PGA anterior</span><strong>{formatGrade(summary.previousPga)}</strong><small>notas finales de semestres previos</small></div>
            <div><span>Créditos rendidos</span><strong>{summary.completedCredits}</strong><small>acumulados hasta este semestre</small></div>
            <div className="pga-highlight"><span>PGA estimado</span><strong>{formatGrade(summary.finalPga)}</strong><small>incluye las tendencias hasta este semestre</small></div>
          </div>
          {workbook?.issue && <p className="uni-course-hint uni-current-note">La hoja aún no tiene notas finales para los ramos de este semestre. Las cifras originales están en el resumen del Excel.</p>}
          <p className="grade-sheet-help">Edita en las celdas o pega desde Excel. Usa «Detalle» para los controles e informes de una evaluación.</p>

          {showAdd && <NewCourseForm semester={semester} onSave={(course) => {
            setTracked((current) => [...current, course]);
            setShowAdd(false);
          }} onClose={() => setShowAdd(false)} />}
          <div className="uni-courses">
            {!courses.length && <p className="uni-empty">Aún no hay ramos cargados en este semestre.</p>}
            {courses.map((course) => (
              <CourseCard key={course.id} course={course} candidates={course.curriculum ? [] : unlinkedRows}
                onAssessmentsChange={(assessments) => saveTrackedCourse(course, assessments)}
                onSync={(grade) => { if (course.curriculum) syncGrade(course.curriculum, grade); }}
                onLink={(target) => { saveTrackedCourse(course, course.assessments, target); setSemester(target.semester); }}
              />
            ))}
          </div>
          {workbook && <details className="school-calculation grades-card">
            <summary>{semesters.indexOf(semester) + 1} Sem · Resumen y evaluaciones auxiliares del Excel</summary>
            <p>Promedio guardado {formatGrade(workbook.semesterAverage)} · PGA inicial {formatGrade(workbook.previousPga)} · Créditos rendidos {workbook.completedCredits ?? '—'} · PGA final {formatGrade(workbook.finalPga)}</p>
            {workbook.issue && <p>{workbook.issue}</p>}
            {semester === '2025-2' && <p>En esta hoja, «Créditos rendidos» es el saldo al inicio del semestre.</p>}
            {semester === '2026-2' && <p>La hoja muestra 210 créditos rendidos. Los ramos del resumen y el denominador del PGA suman 215.</p>}
            {semester === '2027-1' && <p>Los 50 créditos de los ramos listados están planificados y aún no tienen notas finales.</p>}
            {semester === '2027-2' && <p>El Excel menciona un OFG de 10 créditos y cuatro cupos sin nombre. La malla conserva sus ramos identificados.</p>}
            {workbook.issue && <p>Selección Atletismo aparece sin créditos ni nota en esta hoja.</p>}
            {workbook.groups.map((group) => <div key={group.name}>
              <strong>{group.name}{group.weight === undefined ? '' : ' · ' + group.weight + ' %'}</strong>
              {group.grade != null && <p>{group.gradeLabel ?? 'Resultado guardado'} {formatGrade(group.grade)}</p>}
              <ul>{group.rows.map((row, index) => <li key={index}>
                {row.label} · {'points' in row ? (row.points ?? '—') + (typeof row.points === 'number' ? ' puntos' : '') : formatGrade(row.grade)}
                {row.weight === undefined ? '' : ' · ' + row.weight + ' %'}
              </li>)}</ul>
            </div>)}
          </details>}
        </>
      )}
    </div>
  );
}

function CourseCard({ course, candidates, onAssessmentsChange, onSync, onLink }: {
  course: UniversityCourseRow;
  candidates: CurriculumCourse[];
  onAssessmentsChange: (assessments: UniversityAssessment[]) => void;
  onSync: (grade: number) => void;
  onLink: (row: CurriculumCourse) => void;
}) {
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkId, setLinkId] = useState('');
  const total = assessmentWeight(course.assessments);
  const validWeight = validAssessmentWeight(total);
  const { grade, final, gradedWeight, tracking } = courseProgress(course);
  const recorded = normalizeUniversityGrade(course.curriculum?.note ?? '');
  const saved = recorded ?? course.importedNote ?? null;
  const synced = final !== null && final === recorded;
  const target = candidates.find((row) => row.id === linkId);

  return (
    <article className="course-card uni-course-card" data-course-code={course.code}>
      <header className="course-header">
        <div className="course-title">
          <span className="subject-color" style={{ background: course.color }} />
          <div><strong>{course.name}</strong><small>{course.code && <>{course.code} <i /> </>}{course.credits} créditos</small></div>
        </div>
        <div className="course-meta" aria-live="polite">
          {course.room && <span><MapPin size={13} />{course.room}</span>}
          <strong>{formatGrade(grade)}</strong>
          <span>{final !== null ? 'Nota final' : tracking || saved === null ? 'Tendencia actual' : recorded !== null ? 'Nota en la malla' : 'Nota importada'}</span>
        </div>
      </header>

      <UniversityAssessmentSheet assessments={course.assessments} onChange={onAssessmentsChange} />
      {course.bonus !== undefined && <p className="uni-course-hint">Bonificación del Excel +{course.bonus.toLocaleString('es-CL', { maximumFractionDigits: 5 })} a la nota antes del redondeo final.</p>}

      <div className="uni-course-footer">
        <div className={'weight-total ' + (validWeight ? 'weight-valid' : 'weight-warning')}>
          <span aria-live="polite">
            {validWeight ? <Check size={14} aria-hidden="true" /> : <Clock3 size={14} aria-hidden="true" />}
            {course.assessments.length
              ? 'Ponderaciones ' + total.toLocaleString('es-CL') + ' %' + (validWeight ? '' : ' · Deben sumar 100 %')
              : 'Sin evaluaciones'}
          </span>
          {tracking && final === null && <span className="uni-course-hint">{grade === null
            ? 'Ingresa una nota con ponderación para ver la tendencia.'
            : 'Tendencia con notas que cubren el ' + gradedWeight.toLocaleString('es-CL', { maximumFractionDigits: 2 }) + ' %.'}</span>}
        </div>
        <div className="uni-course-actions">
          {course.curriculum ? (
            <button className="ghost-button" disabled={final === null || synced} onClick={() => { if (final !== null) onSync(final); }}>
              {synced ? <Check size={14} /> : <RefreshCw size={14} />}
              {synced ? 'Nota en la malla' : 'Sincronizar nota'}
            </button>
          ) : (
            <button className="ghost-button" aria-expanded={linkOpen} onClick={() => setLinkOpen(!linkOpen)}>Vincular a la malla</button>
          )}
        </div>
      </div>
      <CourseGoal course={course} />
      {tracking && saved !== null && !synced && (
        <p className="uni-course-hint uni-current-note">{recorded === null ? 'Nota importada' : 'Nota actual en la malla'} {formatGrade(saved)}</p>
      )}
      {linkOpen && !course.curriculum && (
        <form className="school-inline-form" onSubmit={(event) => {
          event.preventDefault();
          if (target) { onLink(target); setLinkOpen(false); }
        }}>
          <label>Ramo de la malla
            <select value={linkId} onChange={(event) => setLinkId(event.target.value)} required>
              <option value="">Elige la fila correspondiente</option>
              {candidates.map((row) => <option key={row.id} value={row.id}>{row.sigla} · {row.name} · {row.semester}</option>)}
            </select>
          </label>
          <button className="primary-button" type="submit" disabled={!target}>Vincular</button>
          <small>Si el ramo no figura en la lista, agrégalo en Malla & horarios.</small>
        </form>
      )}
    </article>
  );
}

function NewCourseForm({ semester, onSave, onClose }: {
  semester: string;
  onSave: (course: TrackedCourse) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [credits, setCredits] = useState('10');
  const [room, setRoom] = useState('');

  return (
    <form className="school-inline-form uni-new-course" onSubmit={(event) => {
      event.preventDefault();
      if (!name.trim() || !code.trim()) return;
      onSave({
        id: crypto.randomUUID(),
        name: name.trim(),
        code: code.trim().toUpperCase(),
        credits: Number(credits),
        room: room.trim(),
        semester,
        color: '#b7d7f5',
        assessments: [],
      });
    }}>
      <label>Ramo<input required value={name} onChange={(event) => setName(event.target.value)} /></label>
      <label>Sigla<input required value={code} onChange={(event) => setCode(event.target.value)} /></label>
      <label>Créditos<input type="number" min="0" step="1" required value={credits} onChange={(event) => setCredits(event.target.value)} /></label>
      <label>Sala<input value={room} onChange={(event) => setRoom(event.target.value)} /></label>
      <button className="primary-button" type="submit">Agregar</button>
      <button className="ghost-button" type="button" onClick={onClose}>Cancelar</button>
    </form>
  );
}
