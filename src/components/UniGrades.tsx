import { Check, Clock3, MapPin, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { SetStateAction } from 'react';
import { CurriculumMap } from '@/components/CurriculumMap';
import { defaultCategories } from '@/components/curriculum/curriculumCategories';
import { GradeImportActions } from '@/components/GradeImportDialog';
import { GradeExportMenu } from '@/components/export/GradeExportMenu';
import { universityGradeRows } from '@/lib/gradeExport';
import { UniversityAssessmentSheet } from '@/components/UniversityAssessmentSheet';
import { CourseGoal } from '@/components/university/CourseGoal';
import { CourseAutocomplete } from '@/components/schedule/CourseAutocomplete';
import { useLocalCourseCatalog } from '@/components/schedule/courseSuggestions';
import type { CourseSuggestion } from '@/components/schedule/courseSuggestions';
import { ScheduleBuilder } from '@/components/ScheduleBuilder';
import type { SendSchedule } from '@/components/ScheduleBuilder';
import { formatGrade } from '@/lib/schoolGrades';
import { readStoredValue, writeStoredValue } from '@/lib/storage';
import { mergeUniversityImport } from '@/lib/mergeGradeImport';
import type { UniversityGradeState } from '@/lib/mergeGradeImport';
import {
  assessmentWeight, courseProgress, currentUniversitySemester, normalizeUniversityGrade, semesterSummary,
  universityCourseRows, universitySemesterRange, validAssessmentWeight,
} from '@/lib/universityGrades';
import type { TrackedCourse, UniversityCourseRow } from '@/lib/universityGrades';
import type { CurriculumCourse, UniversityAssessment } from '@/types';
import './university/universityGrades.css';

const curriculumKey = 'claudelendario-curriculum-excel-v1';
const gradesKey = 'claudelendario-university-grades-excel-v1';
const universityStateKey = 'claudelendario-university-state-v2';
function initialCurriculum() {
  return readStoredValue<CurriculumCourse[] | null>(curriculumKey, null)
    ?? readStoredValue<CurriculumCourse[]>('claudelendario-curriculum', []);
}

function initialCourses() {
  const saved = readStoredValue<TrackedCourse[] | null>(gradesKey, null);
  if (saved) return saved;
  const previous = readStoredValue<TrackedCourse[]>('claudelendario-university-grades', []);
  return previous.filter((row) => !['example-MAT1001', 'example-FIS1000', 'example-ING1001'].includes(row.id));
}

export type UniversityView = 'grades' | 'curriculum' | 'schedule';

export function UniGrades({ onSendSchedule, view }: { onSendSchedule: SendSchedule; view?: UniversityView }) {
  const [selectedTab, setTab] = useState<UniversityView>('grades');
  const tab = view ?? selectedTab;
  const [selectedSemester, setSemester] = useState(currentUniversitySemester);
  const [showAdd, setShowAdd] = useState(false);
  const [university, setUniversity] = useState(() => readStoredValue<UniversityGradeState | null>(universityStateKey, null) ?? {
    curriculum: initialCurriculum(), tracked: initialCourses(), showWorkbook: false,
  });
  const { curriculum, tracked } = university;

  useEffect(() => { writeStoredValue(universityStateKey, university); }, [university]);
  const setCurriculum = (update: SetStateAction<CurriculumCourse[]>) => setUniversity((current) => ({
    ...current, curriculum: typeof update === 'function' ? update(current.curriculum) : update,
  }));
  const rows = universityCourseRows(curriculum, tracked, university.excludedCurriculumIds);
  const savedTerms = [...curriculum, ...tracked].map(({ semester }) => semester);
  const currentYear = new Date().getFullYear();
  const admissionYear = university.admissionYear ?? Math.min(currentYear, ...savedTerms
    .filter((term) => /^\d{4}-[12]$/.test(term)).map((term) => Number(term.slice(0, 4))));
  const semesters = universitySemesterRange(admissionYear, university.projectionYear, savedTerms, currentYear);
  const semester = semesters.includes(selectedSemester) ? selectedSemester : semesters[0];
  const lastYear = Math.max(...semesters.filter((term) => /^\d{4}-[12]$/.test(term)).map((term) => Number(term.slice(0, 4))));
  const courses = rows.filter((course) => course.semester === semester);
  const academicCourseIds = new Set(rows.flatMap((row) => row.curriculum ? [row.curriculum.id] : []));
  const summary = semesterSummary(rows, semester);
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
    setUniversity((current) => ({
      ...current,
      tracked: upsertCourse(current.tracked, course),
      excludedCurriculumIds: current.excludedCurriculumIds?.filter((id) => id !== target?.id),
    }));
  };

  const editCourse = ({ curriculum: linked, ...course }: UniversityCourseRow, fields: CourseFields) => {
    setUniversity((current) => {
      const stored = current.tracked.find(({ id }) => id === course.id);
      const updated: TrackedCourse = { ...(stored ?? course), ...fields };
      return {
        ...current,
        tracked: upsertCourse(current.tracked, updated),
        curriculum: linked ? current.curriculum.map((row) => row.id === linked.id ? {
          ...row, sigla: fields.code, name: fields.name, credits: fields.credits, semester: fields.semester,
        } : row) : current.curriculum,
      };
    });
    setSemester(fields.semester);
    setShowAdd(false);
  };

  const deleteCourse = (course: UniversityCourseRow) => {
    const linked = course.curriculum;
    const notice = linked ? ' El ramo seguirá en la malla y quedará fuera del PGA.' : '';
    if (!window.confirm(`¿Eliminar «${course.name}» de Notas Universitarias? Se borrarán sus evaluaciones.${notice}`)) return;
    setUniversity((current) => ({
      ...current,
      tracked: current.tracked.filter(({ id, curriculumId }) => id !== course.id && (!linked || curriculumId !== linked.id)),
      excludedCurriculumIds: linked ? [...new Set([...(current.excludedCurriculumIds ?? []), linked.id])] : current.excludedCurriculumIds,
    }));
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
      {tab === 'curriculum' ? <CurriculumMap courses={curriculum} categories={university.curriculumCategories ?? defaultCategories}
        academicCourseIds={academicCourseIds} onCoursesChange={setCurriculum}
        onPlanChange={(update) => setUniversity((current) => ({
          ...current, ...update(current.curriculum, current.curriculumCategories ?? defaultCategories),
        }))} />
        : tab === 'schedule' ? <ScheduleBuilder curriculum={curriculum} onSend={onSendSchedule} /> : (
        <>
          <GradeImportActions kind="university" defaults={{ level: 'I° Medio', schoolPeriod: 'firstSemester', universityPeriod: semester, admissionYear: university.admissionYear }}
            onImport={(rows, mode) => {
              const imported = rows.filter((row) => row.kind === 'university');
              if (!imported.length) return;
              const next = mergeUniversityImport(university, imported, mode);
              writeStoredValue(universityStateKey, next);
              setUniversity(next);
              setSemester(imported[0].period);
              setShowAdd(false);
            }}>
            <GradeExportMenu filename="notas-universitarias" periodSlug={semester} currentLabel={`Semestre ${semester}`}
              sheetName="Notas universitarias" rows={(all) => universityGradeRows(all ? rows : courses)} />
          </GradeImportActions>
          <div className="academic-controls uni-controls uni-period-controls">
            <AdmissionYearForm key={admissionYear} year={admissionYear}
              onSave={(year) => setUniversity((current) => ({ ...current, admissionYear: year }))} />
            <label>Semestre <select className="compact-select" value={semester} onChange={(event) => {
              setSemester(event.target.value);
              setShowAdd(false);
            }}>{semesters.map((term) => <option key={term}>{term}</option>)}</select></label>
            <button type="button" className="ghost-button" disabled={lastYear >= 9999} onClick={() => {
              setUniversity((current) => ({ ...current, projectionYear: lastYear + 1 }));
              setSemester(`${lastYear + 1}-1`);
              setShowAdd(false);
            }}><Plus size={15} aria-hidden="true" />Proyectar otro año</button>
            <button type="button" className="primary-button" aria-expanded={showAdd} onClick={() => setShowAdd(!showAdd)}><Plus size={15} aria-hidden="true" />Agregar ramo</button>
          </div>

          <div className="uni-summary" aria-live="polite">
            <div><span>Créditos tomados</span><strong>{summary.takenCredits}</strong><small>en este semestre</small></div>
            <div><span>Promedio semestral</span><strong>{formatGrade(summary.semesterAverage)}</strong><small>tendencia ponderada por créditos</small></div>
            <div><span>PGA anterior</span><strong>{formatGrade(summary.previousPga)}</strong><small>notas finales de semestres previos</small></div>
            <div><span>Créditos rendidos</span><strong>{summary.completedCredits}</strong><small>acumulados hasta este semestre</small></div>
            <div className="pga-highlight"><span>PGA estimado</span><strong>{formatGrade(summary.finalPga)}</strong><small>incluye las tendencias hasta este semestre</small></div>
          </div>
          <p className="grade-sheet-help">Edita en las celdas o pega desde Excel. Usa «Detalle» para los controles e informes de una evaluación.</p>

          {showAdd && <CourseForm semester={semester} semesters={semesters} onSave={(fields) => {
            const course = { ...fields, id: crypto.randomUUID(), color: '#b7d7f5', assessments: [] };
            setUniversity((current) => ({ ...current, tracked: [...current.tracked, course] }));
            setSemester(fields.semester);
            setShowAdd(false);
          }} onClose={() => setShowAdd(false)} />}
          <div className="uni-courses">
            {!courses.length && <p className="uni-empty">Aún no hay ramos cargados en este semestre.</p>}
            {courses.map((course) => (
              <CourseCard key={course.id} course={course} candidates={course.curriculum ? [] : unlinkedRows}
                semesters={semesters} onEdit={(fields) => editCourse(course, fields)} onDelete={() => deleteCourse(course)}
                onAssessmentsChange={(assessments) => saveTrackedCourse(course, assessments)}
                onSync={(grade) => { if (course.curriculum) syncGrade(course.curriculum, grade); }}
                onLink={(target) => { saveTrackedCourse(course, course.assessments, target); setSemester(target.semester); }}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function CourseCard({ course, candidates, semesters, onEdit, onDelete, onAssessmentsChange, onSync, onLink }: {
  course: UniversityCourseRow;
  candidates: CurriculumCourse[];
  semesters: string[];
  onEdit: (fields: CourseFields) => void;
  onDelete: () => void;
  onAssessmentsChange: (assessments: UniversityAssessment[]) => void;
  onSync: (grade: number) => void;
  onLink: (row: CurriculumCourse) => void;
}) {
  const [linkOpen, setLinkOpen] = useState(false);
  const [editing, setEditing] = useState(false);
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

      <div className="uni-course-actions uni-course-management">
        <button type="button" className="ghost-button" aria-expanded={editing} onClick={() => setEditing(!editing)}>
          <Pencil size={14} aria-hidden="true" />Editar ramo
        </button>
        <button type="button" className="ghost-button danger-button" onClick={onDelete}>
          <Trash2 size={14} aria-hidden="true" />Eliminar ramo
        </button>
      </div>
      {editing && <CourseForm course={course} semester={course.semester} semesters={semesters} onSave={(fields) => {
        onEdit(fields);
        setEditing(false);
      }} onClose={() => setEditing(false)} />}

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

function upsertCourse(courses: TrackedCourse[], course: TrackedCourse) {
  return courses.some(({ id }) => id === course.id)
    ? courses.map((item) => item.id === course.id ? course : item)
    : [...courses, course];
}

function AdmissionYearForm({ year, onSave }: { year: number; onSave: (year: number) => void }) {
  const [draft, setDraft] = useState(String(year));
  return <form className="uni-admission-year" onSubmit={(event) => {
    event.preventDefault();
    const value = Number(draft);
    if (Number.isInteger(value) && value >= 1900 && value <= 9999) onSave(value);
  }}>
    <label>Año de ingreso <input type="number" min="1900" max="9999" required value={draft}
      onChange={(event) => setDraft(event.target.value)} /></label>
    <button type="submit" className="ghost-button" disabled={Number(draft) === year}>Guardar año</button>
  </form>;
}

type CourseFields = Pick<TrackedCourse, 'name' | 'code' | 'credits' | 'room' | 'semester'>;

function CourseForm({ course, semester, semesters, onSave, onClose }: {
  course?: UniversityCourseRow;
  semester: string;
  semesters: string[];
  onSave: (fields: CourseFields) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(course?.name ?? '');
  const [code, setCode] = useState(course?.code ?? '');
  const [credits, setCredits] = useState(String(course?.credits ?? 10));
  const [room, setRoom] = useState(course?.room ?? '');
  const [term, setTerm] = useState(semester);
  const catalog = useLocalCourseCatalog(term);
  const requiresCode = !course || Boolean(course.code);

  function selectCatalogCourse(selected: CourseSuggestion) {
    setName(selected.course.nombre);
    setCode(selected.course.sigla);
    const creditsFromCatalog = selected.course.secciones.find(({ creditos: value }) => value > 0)?.creditos
      ?? selected.course.secciones[0]?.creditos;
    if (creditsFromCatalog !== undefined) setCredits(String(creditsFromCatalog));
  }

  return (
    <form className="school-inline-form uni-new-course" onSubmit={(event) => {
      event.preventDefault();
      if (!name.trim() || (requiresCode && !code.trim())) return;
      onSave({
        name: name.trim(),
        code: code.trim().toUpperCase(),
        credits: Number(credits),
        room: room.trim(),
        semester: term,
      });
    }}>
      <CourseAutocomplete label="Ramo" value={name} placeholder="Nombre del ramo" catalog={catalog}
        required onChange={setName} onSelect={selectCatalogCourse} />
      <CourseAutocomplete label="Sigla" value={code} placeholder="Ej. MAT1610" catalog={catalog}
        required={requiresCode} onChange={setCode} onSelect={selectCatalogCourse} />
      <label>Créditos<input type="number" min="0" step="1" required value={credits} onChange={(event) => setCredits(event.target.value)} /></label>
      <label>Sala<input value={room} onChange={(event) => setRoom(event.target.value)} /></label>
      <label>Semestre<select value={term} onChange={(event) => setTerm(event.target.value)}>
        {semesters.map((option) => <option key={option}>{option}</option>)}
      </select></label>
      {course?.curriculum && <small>Los datos del ramo vinculado también se actualizan en la malla.</small>}
      <button className="primary-button" type="submit">{course ? 'Guardar cambios' : 'Agregar'}</button>
      <button className="ghost-button" type="button" onClick={onClose}>Cancelar</button>
    </form>
  );
}
