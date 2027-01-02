import { CalendarPlus, ChevronLeft, ChevronRight, Plus, Search, Trash2, Upload } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { ChangeEvent, CSSProperties } from 'react';
import { CourseReviewsLink } from '@/components/CourseReviewsLink';
import { CourseAutocomplete } from '@/components/schedule/CourseAutocomplete';
import { HistoricalWarnings } from '@/components/schedule/HistoricalWarnings';
import { ScheduleDownload } from '@/components/schedule/ScheduleDownload';
import { ScheduleTextImport } from '@/components/schedule/ScheduleTextImport';
import { useLocalCourseCatalog } from '@/components/schedule/courseSuggestions';
import type { LocalCourseCatalog } from '@/components/schedule/courseSuggestions';
import { restoreSemesterFavorites, restoreSemesterPlan, semesterFavoritesKey, semesterPlanKey } from '@/components/schedule/semesterPlans';
import type { Plan, SavedSchedule } from '@/components/schedule/semesterPlans';
import { mergeTextSchedule } from '@/components/schedule/parseScheduleText';
import { useAuth } from '@/context/useAuth';
import { buscacursosApiUrl, canScheduleSection, fetchOfficialCourses, filterLocalCourses, hasLocalBuscaCursos, normalizeLookup, toScheduleCourse } from '@/lib/buscacursos';
import type { OfficialCourse } from '@/lib/buscacursos';
import { activityPalette, activityTypes, normalizeCourseCode, overlapActivities, parseUcModules, projectScheduleEvents, scheduleCombinations, scheduleDateKey, ucDays, ucModules } from '@/lib/schedule';
import type { ScheduleActivity, ScheduleCourse, ScheduleFilters, ScheduleMeeting, ScheduleOptions, ScheduleSection, SelectedSection } from '@/lib/schedule';
import { mergeScheduleCourses, readScheduleFile } from '@/lib/scheduleImport';
import { readNavigationPreference, writeNavigationPreference } from '@/lib/navigationPreferences';
import { writeStoredValue } from '@/lib/storage';
import type { CalendarEvent, CurriculumCourse } from '@/types';

export type SendSchedule = (events: CalendarEvent[], from: string, to: string) => void;

const emptyMeeting: ScheduleMeeting = { type: 'Cátedra', modules: '', room: '' };
const scheduleTerms = [
  { id: '2027-1', label: '2027-1 · Primer semestre' },
  { id: '2026-3', label: '2026-3 · TAV' },
  { id: '2026-2', label: '2026-2 · Segundo semestre' },
  { id: '2026-1', label: '2026-1 · Primer semestre' },
];

const fallbackSemester = scheduleTerms.find(({ id }) => hasLocalBuscaCursos(id))?.id ?? scheduleTerms[0].id;
const sectionNoun = (count: number) => count === 1 ? 'sección' : 'secciones';

function isAvailableSemester(value: string | null, remoteAvailable: boolean): value is string {
  return value !== null && scheduleTerms.some(({ id }) => id === value) &&
    (hasLocalBuscaCursos(value) || remoteAvailable);
}

function sectionDetails(section: ScheduleSection) {
  return [section.professor || 'Profesor sin informar', section.campus || 'Campus sin informar',
    section.needsScheduleReview && 'Horario incompleto'].filter(Boolean).join(' · ');
}

interface ScheduleBuilderProps {
  curriculum: CurriculumCourse[];
  onSend: SendSchedule;
}

export function ScheduleBuilder(props: ScheduleBuilderProps) {
  const { user } = useAuth();
  const [semester, setSemester] = useState(() => readNavigationPreference('schedule-term'));
  const remoteAvailable = Boolean(user && buscacursosApiUrl);
  const activeSemester = isAvailableSemester(semester, remoteAvailable) ? semester : fallbackSemester;
  return <SemesterSchedule key={activeSemester} {...props} activeSemester={activeSemester}
    onSemesterChange={(next) => {
      if (!isAvailableSemester(next, remoteAvailable)) return;
      writeNavigationPreference('schedule-term', next);
      setSemester(next);
    }} remoteAvailable={remoteAvailable} accountId={user?.id} />;
}

function SemesterSchedule({ curriculum, onSend, activeSemester, onSemesterChange, remoteAvailable, accountId }: ScheduleBuilderProps & {
  activeSemester: string;
  onSemesterChange: (semester: string) => void;
  remoteAvailable: boolean;
  accountId?: string;
}) {
  const localCatalog = useLocalCourseCatalog(activeSemester);
  const [plan, setPlan] = useState(() => restoreSemesterPlan(activeSemester));
  const [code, setCode] = useState('');
  const [courseError, setCourseError] = useState('');
  const [editor, setEditor] = useState<{ code: string; nrc?: string } | null>(null);
  const [position, setPosition] = useState(0);
  const [calculation, setCalculation] = useState<{ plan: Plan; options?: ScheduleOptions }>();
  const [saved, setSaved] = useState(() => restoreSemesterFavorites(activeSemester));
  const [savedName, setSavedName] = useState('');
  const [openSaved, setOpenSaved] = useState('');
  const [compareSaved, setCompareSaved] = useState('');
  const [importing, setImporting] = useState(false);
  const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(null);
  const [storageError, setStorageError] = useState(false);

  useEffect(() => {
    try { writeStoredValue(semesterPlanKey(activeSemester), plan); setStorageError(false); }
    catch { setStorageError(true); }
  }, [activeSemester, plan]);

  const { courses, filters } = plan;
  useEffect(() => {
    const controller = new AbortController();
    void scheduleCombinations(plan.courses, plan.filters, controller.signal).then((options) => {
      if (!controller.signal.aborted) setCalculation({ plan, options });
    }).catch(() => {
      if (!controller.signal.aborted) setCalculation({ plan });
    });
    return () => controller.abort();
  }, [plan]);

  const options = calculation?.plan === plan ? calculation.options : undefined;
  const total = options?.selections.length ?? 0;
  const opened = saved.find(({ id }) => id === openSaved);
  const compared = saved.find(({ id }) => id === compareSaved && id !== openSaved);
  const selection = opened?.selection ?? options?.selections[position] ?? [];
  const activeCourse = courses.find((course) => course.code === editor?.code);
  const campuses = [...new Set(courses.flatMap((course) => course.sections.map((section) => section.campus)).filter(Boolean))].sort();
  const catalogByCode = new Map(curriculum.map((course) => [normalizeCourseCode(course.sigla), course]));
  const credits = selection.reduce((total, { section }) => total + section.credits, 0);

  const updateCourses = (update: (courses: ScheduleCourse[]) => ScheduleCourse[]) => {
    setPosition(0);
    setOpenSaved('');
    setPlan((current) => {
      const next = update(current.courses);
      const scopedCourseRemoved = current.filters.professorCourse && !next.some((course) => course.code === current.filters.professorCourse);
      return { courses: next, filters: scopedCourseRemoved ? { ...current.filters, professor: '', professorCourse: '' } : current.filters };
    });
  };
  const updateFilters = (next: Partial<ScheduleFilters>) => {
    setPosition(0);
    setOpenSaved('');
    setPlan((current) => ({ ...current, filters: { ...current.filters, ...next } }));
  };

  function saveFavorites(next: SavedSchedule[]) {
    try {
      writeStoredValue(semesterFavoritesKey(activeSemester), next);
      setSaved(next);
      return true;
    } catch {
      setNotice({ text: 'El navegador no pudo guardar los horarios favoritos.', error: true });
      return false;
    }
  }

  function toggleSection(course: ScheduleCourse, section: ScheduleSection, pin: boolean) {
    updateCourses((current) => current.map((item) => {
      if (item.code !== course.code) return item;
      const isFixed = item.fixedNrc === section.nrc;
      return {
        ...item,
        fixedNrc: isFixed ? undefined : pin ? section.nrc : item.fixedNrc,
        sections: item.sections.map((entry) => entry.nrc === section.nrc
          ? { ...entry, excluded: pin ? false : !entry.excluded } : entry),
      };
    }));
  }

  const importFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setImporting(true);
    setNotice(null);
    try {
      const incoming = await readScheduleFile(file, activeSemester);
      updateCourses((current) => mergeScheduleCourses(current, incoming));
      setEditor(null);
      setNotice({ text: incoming.length + ' ramo(s) importados.', error: false });
    } catch (error) {
      setNotice({ text: error instanceof Error ? error.message : 'No se pudo importar el archivo.', error: true });
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="uc-schedule">
      <div className="page-heading uc-schedule-heading">
        <div><h2>Generador de horarios</h2><p>Plan de {activeSemester} · Los ramos y favoritos se guardan por semestre.</p></div>
        <label className="ghost-button uc-file-button"><Upload size={15} /> {importing ? 'Importando…' : 'Importar JSON o CSV'}
          <input type="file" accept=".json,.csv" disabled={importing} onChange={(event) => void importFile(event)} />
        </label>
      </div>
      {notice && <p className={notice.error ? 'uc-inline-error' : 'uc-inline-status'} role={notice.error ? 'alert' : 'status'}>{notice.text}</p>}
      {storageError && <p className="uc-inline-error" role="alert">El navegador no pudo guardar los cambios del generador.</p>}
      <ScheduleTextImport onImport={(incoming) => {
        updateCourses((current) => mergeTextSchedule(current, incoming, catalogByCode));
        setEditor(null);
        const sections = incoming.reduce((count, course) => count + course.sections.length, 0);
        setNotice({ text: `Importación de texto completada · ${incoming.length} ${incoming.length === 1 ? 'ramo' : 'ramos'} y ${sections} ${sectionNoun(sections)}.`, error: false });
      }} />
      <div className="uc-schedule-layout">
        <div className="uc-schedule-config">
          <BuscaCursosSearch courses={courses} activeSemester={activeSemester} onSemesterChange={onSemesterChange}
            localCatalog={localCatalog} remoteAvailable={remoteAvailable} accountId={accountId} importing={importing} onChoose={(course) => {
            if (course.sections.some(({ source }) => source?.semester !== activeSemester)) {
              setNotice({ text: 'Las secciones deben pertenecer al semestre ' + activeSemester + '.', error: true });
              return;
            }
            updateCourses((current) => mergeScheduleCourses(current, [course]));
            const count = course.sections.length;
            setNotice({ text: `${course.code} · ${count} ${sectionNoun(count)} ${count === 1 ? 'agregada o actualizada' : 'agregadas o actualizadas'}.`, error: false });
          }} />
          <section className="grades-card uc-card">
            <h3>Ramos y secciones</h3>
            <form className="uc-add-course" onSubmit={(event) => {
              event.preventDefault();
              const sigla = normalizeCourseCode(code);
              if (!/^[A-Z][A-Z0-9-]*$/.test(sigla)) { setCourseError('Ingresa una sigla válida, por ejemplo MAT1610.'); return; }
              if (courses.some((course) => course.code === sigla)) { setCourseError('Ese ramo ya está en tu horario.'); return; }
              const localCourse = localCatalog.status === 'ready'
                ? localCatalog.courses.find((entry) => normalizeCourseCode(entry.sigla) === sigla) : undefined;
              const name = localCourse?.nombre || catalogByCode.get(sigla)?.name || '';
              if (localCourse) {
                updateCourses((current) => mergeScheduleCourses(current, [catalogScheduleCourse(localCourse)]));
                const count = localCourse.secciones.length;
                setNotice({ text: `${sigla} · ${count} ${sectionNoun(count)} ${count === 1 ? 'agregada' : 'agregadas'}.`, error: false });
              } else {
                updateCourses((current) => [...current, { code: sigla, name, sections: [] }]);
                setEditor({ code: sigla });
              }
              setCode('');
              setCourseError('');
            }}>
              <CourseAutocomplete label="Sigla" value={code} catalog={localCatalog} placeholder="MAT1610" required
                onChange={(value) => { setCode(value); setCourseError(''); }}
                onSelect={({ course }) => { setCode(course.sigla); setCourseError(''); }} />
              <button className="primary-button" type="submit"><Plus size={15} /> Agregar ramo</button>
            </form>
            {courseError && <p className="uc-inline-error" role="alert">{courseError}</p>}
            <p className="grade-sheet-help">Agrega a cada sección todos sus bloques obligatorios.</p>
            <div className="uc-added-courses">
            {courses.map((course) => (
              <article className="uc-course" key={course.code}>
                <header>
                  <div><strong>{course.code}</strong>{course.name && <small>{course.name}</small>}</div>
                  <CourseReviewsLink code={course.code} />
                  <button type="button" className="icon-button danger-button" aria-label={'Quitar ramo ' + course.code} onClick={() => {
                    updateCourses((current) => current.filter((item) => item.code !== course.code));
                    if (editor?.code === course.code) setEditor(null);
                  }}><Trash2 size={14} /></button>
                </header>
                {course.fixedNrc && <p className="grade-sheet-help">Las combinaciones de este ramo usan el NRC {course.fixedNrc}.</p>}
                {course.sections.map((section) => (
                  <div className="uc-section-row" key={section.nrc}>
                    <div><strong>NRC {section.nrc}{section.number && ' · Sección ' + section.number}</strong>
                      <small>{sectionDetails(section)} · {section.credits} cr</small>
                      <small>{section.meetings.map(({ type, modules, room }) => [type, modules, room].filter(Boolean).join(' ')).join(' / ')}</small>
                    </div>
                    <div className="uc-toggles uc-section-toggles">
                      <button type="button" aria-pressed={!section.excluded} aria-label={`Incluir NRC ${section.nrc}`}
                        onClick={() => toggleSection(course, section, false)}>{section.excluded ? 'No agregar' : 'Agregar'}</button>
                      <button type="button" aria-pressed={course.fixedNrc === section.nrc} aria-label={`Fijar NRC ${section.nrc}`}
                        onClick={() => toggleSection(course, section, true)}>{course.fixedNrc === section.nrc ? 'Fijada' : 'Fijar'}</button>
                    </div>
                    <button type="button" className="school-text-button" onClick={() => setEditor({ code: course.code, nrc: section.nrc })}>Editar</button>
                    <button type="button" className="icon-button danger-button" aria-label={'Quitar sección ' + section.nrc} onClick={() => {
                      updateCourses((current) => current.map((item) => item.code === course.code
                        ? { ...item, fixedNrc: item.fixedNrc === section.nrc ? undefined : item.fixedNrc,
                          sections: item.sections.filter((entry) => entry.nrc !== section.nrc) } : item));
                      if (editor?.code === course.code && editor.nrc === section.nrc) setEditor(null);
                    }}><Trash2 size={13} /></button>
                  </div>
                ))}
                {activeCourse?.code === course.code && editor ? (
                  <SectionForm key={course.code + ':' + (editor.nrc ?? 'new')} course={course} nrc={editor.nrc}
                    defaultCredits={curriculum.find((item) => normalizeCourseCode(item.sigla) === course.code)?.credits}
                    onClose={() => setEditor(null)}
                    onSave={(section) => {
                      const previousNrc = editor.nrc;
                      updateCourses((current) => current.map((item) => item.code === course.code ? {
                        ...item, fixedNrc: previousNrc && item.fixedNrc === previousNrc ? section.nrc : item.fixedNrc,
                        sections: previousNrc ? item.sections.map((entry) => entry.nrc === previousNrc ? section : entry) : [...item.sections, section],
                      } : item));
                      setEditor(null);
                    }} />
                ) : <button type="button" className="ghost-button uc-add-section" onClick={() => setEditor({ code: course.code })}><Plus size={14} /> Agregar sección</button>}
              </article>
            ))}
            </div>
            <details className="school-calculation uc-import-example">
              <summary>Formato de importación</summary>
              <p>En CSV usa una fila por actividad y repite la sigla y el NRC. Si el NRC ya existe para ese ramo, se actualiza la sección.</p>
              <pre>{'Sigla;NRC;Sección;Profesor;Campus;Créditos;Tipo;Módulos;Sala\nMAT1610;12345;1;Ana Pérez;San Joaquín;10;Cátedra;L-W-V:1;A101\nMAT1610;12345;1;Ana Pérez;San Joaquín;10;Ayudantía;M-J:3;A202'}</pre>
              <p>En JSON puedes agrupar los horarios dentro de cada sección.</p>
              <pre>{JSON.stringify({ ramos: [{ sigla: 'MAT1610', secciones: [{ nrc: '12345', profesor: 'Ana Pérez', campus: 'San Joaquín', creditos: 10, horarios: [{ tipo: 'Cátedra', modulos: 'L-W-V:1', sala: 'A101' }] }] }] }, null, 2)}</pre>
            </details>
          </section>
        </div>

          <section className="grades-card uc-card uc-filters">
            <h3>Restricciones</h3>
            <div className="uc-restriction-grid">
            <fieldset><legend>Permitir topes entre</legend><div className="uc-toggles">
              {overlapActivities.map((type) => <button type="button" key={type} aria-pressed={filters.allowedOverlaps.includes(type)}
                onClick={() => updateFilters({ allowedOverlaps: filters.allowedOverlaps.includes(type)
                  ? filters.allowedOverlaps.filter((activity) => activity !== type) : [...filters.allowedOverlaps, type] })}>{type === 'Taller' ? 'Talleres' : `${type}s`}</button>)}
            </div>
              <p className="grade-sheet-help">Para permitir un tope, activa el tipo de ambas actividades.</p>
            </fieldset>
            <div className="uc-filter-fields">
              <label>Campus<select value={filters.campus} onChange={(event) => updateFilters({ campus: event.target.value })}>
                <option value="">Todos</option>
                {filters.campus && !campuses.includes(filters.campus) && <option>{filters.campus}</option>}
                {campuses.map((campus) => <option key={campus}>{campus}</option>)}
              </select></label>
              <label>Profesor<input value={filters.professor} onChange={(event) => updateFilters({ professor: event.target.value })} placeholder="Buscar por nombre" /></label>
              {filters.professor.trim() && <label>Buscar profesor en<select value={filters.professorCourse} onChange={(event) => updateFilters({ professorCourse: event.target.value })}>
                <option value="">Todos los ramos</option>
                {courses.map((course) => <option key={course.code} value={course.code}>{course.code}</option>)}
              </select></label>}
            </div>
            <label className="uc-check"><input type="checkbox" checked={filters.freeLunch} onChange={(event) => updateFilters({ freeLunch: event.target.checked })} /> Almuerzo libre · 13:30–14:50</label>
            <fieldset><legend>Días libres</legend><div className="uc-toggles">
              {ucDays.map(({ code, name }) => <button type="button" key={code} aria-pressed={filters.freeDays.includes(code)}
                onClick={() => updateFilters({ freeDays: filters.freeDays.includes(code)
                  ? filters.freeDays.filter((day) => day !== code) : [...filters.freeDays, code] })}>{name}</button>)}
            </div></fieldset>
            <fieldset><legend>Evitar módulos</legend><div className="uc-toggles">
              {ucModules.filter(({ code }) => code !== 'ALM').map(({ code, start }) => <button type="button"
                aria-label={'Evitar módulo ' + code + ', ' + start} aria-pressed={filters.avoidedModules.includes(code)} key={code}
                onClick={() => updateFilters({ avoidedModules: filters.avoidedModules.includes(code)
                  ? filters.avoidedModules.filter((module) => module !== code) : [...filters.avoidedModules, code] })}>
                {code} <small>{start}</small>
              </button>)}
            </div></fieldset>
            </div>
          </section>

        <HistoricalWarnings key={activeSemester} semester={activeSemester} courseCodes={courses.map((course) => course.code)} />

        <section className="grades-card uc-card uc-results">
          <div className="uc-result-header">
            <div><h3>Horario semanal</h3>{selection.length > 0 && <p>{credits} créditos · {selection.length} ramos</p>}</div>
            {opened ? <button type="button" className="ghost-button" onClick={() => setOpenSaved('')}>Volver a combinaciones</button>
              : <nav aria-label="Combinaciones de horario" className="uc-option-nav">
                <button type="button" className="icon-button" aria-label="Opción anterior" disabled={position === 0 || !total} onClick={() => setPosition(position - 1)}><ChevronLeft size={16} /></button>
                <strong aria-live="polite">{total ? `${position + 1} - ${total}` : 'Sin opciones'}</strong>
                <button type="button" className="icon-button" aria-label="Opción siguiente" disabled={position + 1 >= total} onClick={() => setPosition(position + 1)}><ChevronRight size={16} /></button>
                {position > 0 && <button type="button" className="school-text-button" onClick={() => setPosition(0)}>Primera</button>}
              </nav>}
          </div>
          {opened && <h4>{opened.name}</h4>}
          {!opened && options?.limit === 'options' && <p className="grade-sheet-help">Se muestran las primeras {total} combinaciones. Hay más opciones.</p>}
          {!opened && options?.limit === 'work' && <p className="grade-sheet-help">La búsqueda alcanzó su límite de trabajo. Ajusta los filtros o fija secciones para reducir las alternativas.</p>}
          {!selection.length && <p className="uc-empty" role="status">
            {!courses.length ? 'Agrega un ramo para empezar.'
              : calculation?.plan !== plan ? 'Calculando combinaciones…'
                : !options ? 'No se pudieron calcular las combinaciones.'
                  : options.unavailable.length ? options.unavailable.map(({ code, reasons }) => `${code}: ${reasons.join(', ')}.`).join(' ')
                    : options.limit === 'work' ? 'Sin opciones en la parte explorada.'
                      : 'Las secciones compatibles con los filtros tienen topes no permitidos entre ramos.'}
          </p>}
          {selection.length > 0 && <div className="export-grade-action"><ScheduleDownload semester={activeSemester} selection={selection} /></div>}
          <ScheduleWeek selection={selection} />
          {selection.length > 0 && <>
            <div className="uc-selected-sections">{selection.map(({ course, section }) =>
              <span key={course.code} title={section.professor || undefined}>
                <strong>{course.code}</strong> NRC {section.nrc}{section.campus && ' · ' + section.campus}
              </span>)}</div>
            {!opened && <form className="uc-form-buttons uc-save-schedule" onSubmit={(event) => {
              event.preventDefault();
              const name = savedName.trim() || `Opción ${position + 1} · ${new Date().toLocaleDateString('es-CL')}`;
              const snapshot = selection.map((item) => ({
                ...item, course: { code: item.course.code, name: item.course.name, sections: [item.section] },
              }));
              if (saveFavorites([...saved, { id: crypto.randomUUID(), name, selection: snapshot }])) {
                setSavedName('');
                setNotice({ text: `Horario guardado: ${name}`, error: false });
              }
            }}>
              <label>Nombre opcional<input value={savedName} maxLength={80} onChange={(event) => setSavedName(event.target.value)} placeholder="Opción A - Sin viernes" /></label>
              <button className="ghost-button" type="submit">Guardar horario</button>
            </form>}
            <ExportControls selection={selection} onSend={onSend} />
          </>}
          {saved.length > 0 && <section className="uc-saved-schedules">
            <h4>Horarios guardados</h4>
            {saved.map(({ id, name }) => <div className="uc-section-row" key={id}>
              <div><strong>{name}</strong></div>
              <button type="button" className="ghost-button" onClick={() => {
                setOpenSaved(id);
                if (compareSaved === id) setCompareSaved('');
              }}>{openSaved === id ? 'Abierto' : 'Abrir'}</button>
              <button type="button" className="ghost-button" aria-pressed={compareSaved === id}
                disabled={openSaved === id} onClick={() => setCompareSaved(compareSaved === id ? '' : id)}>
                {compareSaved === id ? 'Quitar comparación' : 'Comparar'}
              </button>
              <button type="button" className="icon-button danger-button" aria-label={`Eliminar ${name}`} onClick={() => {
                if (!saveFavorites(saved.filter((item) => item.id !== id))) return;
                if (openSaved === id) setOpenSaved('');
                if (compareSaved === id) setCompareSaved('');
              }}><Trash2 size={14} /></button>
            </div>)}
            {compared && <><h4>Comparación · {compared.name}</h4><ScheduleWeek selection={compared.selection} /></>}
          </section>}
        </section>
      </div>
    </div>
  );
}

function catalogScheduleCourse(course: OfficialCourse): ScheduleCourse {
  return {
    code: course.sigla, name: course.nombre,
    sections: course.secciones.flatMap((section) => toScheduleCourse(course, section).sections),
  };
}

function BuscaCursosSearch({ courses, activeSemester, onSemesterChange, localCatalog, remoteAvailable, accountId, importing, onChoose }: {
  courses: ScheduleCourse[];
  activeSemester: string;
  onSemesterChange: (semester: string) => void;
  localCatalog: LocalCourseCatalog;
  remoteAvailable: boolean;
  accountId?: string;
  importing: boolean;
  onChoose: (course: ScheduleCourse) => void;
}) {
  const [code, setCode] = useState('');
  const [results, setResults] = useState<OfficialCourse[] | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [campus, setCampus] = useState('');
  const [professor, setProfessor] = useState('');
  const [school, setSchool] = useState('');
  const [area, setArea] = useState('');
  const [format, setFormat] = useState('');
  const [completeOnly, setCompleteOnly] = useState(false);
  const [browseAll, setBrowseAll] = useState(false);
  const [settledCode, setSettledCode] = useState('');
  const [resultLimit, setResultLimit] = useState(30);
  const professorList = useId();
  const semesterSelect = useId();
  const local = hasLocalBuscaCursos(activeSemester);
  const catalogCourses = localCatalog.status === 'ready' ? localCatalog.courses : null;
  const source = catalogCourses ?? results;
  const options = useMemo(() => {
    const sections = source?.flatMap((course) => course.secciones) ?? [];
    const sorted = (values: (string | undefined)[]) => [...new Set(values.filter((value): value is string => Boolean(value)))]
      .sort((a, b) => a.localeCompare(b, 'es-CL'));
    return {
      campuses: sorted(sections.map((section) => section.campus)),
      schools: sorted(sections.flatMap((section) => section.escuelas ?? [])),
      formats: sorted(sections.map((section) => section.formato)),
      areas: sorted(sections.map((section) => section.areaFg)),
      professors: sorted(sections.flatMap((section) => section.profesor.split(/\s+,\s+/))),
    };
  }, [source]);
  const showResults = browseAll || Boolean(settledCode.trim() || campus || school || area || format || professor || completeOnly);
  const activeResults = useMemo(() => local
    ? showResults && catalogCourses && filterLocalCourses(catalogCourses, settledCode)
    : results, [local, showResults, catalogCourses, settledCode, results]);
  const sectionCount = activeResults ? activeResults.reduce((total, course) => total + course.secciones.length, 0) : 0;
  const professorQuery = normalizeLookup(professor);
  const visibleByCourse = useMemo(() => (activeResults || []).map((course) => ({
    course,
    visible: course.secciones.filter((section) =>
      (!campus || section.campus === campus) &&
      (!school || section.escuelas?.includes(school)) &&
      (!area || section.areaFg === area) &&
      (!format || section.formato === format) &&
      normalizeLookup(section.profesor).includes(professorQuery) &&
      (!completeOnly || canScheduleSection(section))),
  })).filter(({ visible }) => visible.length), [activeResults, campus, school, area, format, professorQuery, completeOnly]);
  const visibleCount = visibleByCourse.reduce((total, { visible }) => total + visible.length, 0);
  const professorSuggestions = useMemo(() => professorQuery
    ? options.professors.filter((name) => normalizeLookup(name).includes(professorQuery)).slice(0, 20) : [],
    [options.professors, professorQuery]);
  const pending = useRef<{ controller?: AbortController }>({});
  const lookupInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!local) return;
    const timer = window.setTimeout(() => setSettledCode(code), 160);
    return () => window.clearTimeout(timer);
  }, [code, local]);

  useEffect(() => setResultLimit(30), [settledCode, campus, school, area, format, professorQuery, completeOnly]);

  useEffect(() => {
    const request = pending.current;
    return () => request.controller?.abort();
  }, [accountId]);

  function changeCode(value: string) {
    setCode(value);
    setResults(null);
    setError('');
  }

  const search = async () => {
    if (local) {
      setSettledCode(code);
      setBrowseAll(true);
      return;
    }
    if (loading) return;
    setResults(null);
    setError('');
    const sigla = normalizeCourseCode(code);
    if (!local && !/^[A-Z][A-Z0-9-]{1,15}$/.test(sigla)) {
      setError('Ingresa una sigla como IEE2103 para consultar este semestre.');
      return;
    }
    const controller = new AbortController();
    pending.current.controller = controller;
    const timeout = window.setTimeout(() => controller.abort(new DOMException('Timeout', 'TimeoutError')), 16_000);
    setLoading(true);
    try {
      const result = await fetchOfficialCourses(activeSemester, sigla, controller.signal);
      if (!controller.signal.aborted) {
        setCampus('');
        setResults([result]);
      }
    } catch (issue) {
      if (controller.signal.reason?.name === 'TimeoutError') setError('La búsqueda tardó demasiado. Intenta de nuevo.');
      else if (!controller.signal.aborted) {
        setError(issue instanceof Error && !(issue instanceof TypeError) ? issue.message
          : 'No se pudo conectar con el endpoint. Revisa la URL del backend y que permita el origen de esta app.');
      }
    } finally {
      window.clearTimeout(timeout);
      if (pending.current.controller === controller) setLoading(false);
    }
  };

  return (
    <section className="grades-card uc-card uc-lookup">
      <h3>Oferta de BuscaCursos UC</h3>
      {activeSemester === '2026-3' && <div className="study-notice">
        <p>Estás viendo la TAV, que corresponde a los cursos de verano de enero. Para planificar el primer semestre regular (clases desde el 3 de marzo), cambia el selector Semestre a 2027-1.</p>
        {isAvailableSemester('2027-1', remoteAvailable) && <button type="button" className="ghost-button" disabled={loading || importing}
          onClick={() => onSemesterChange('2027-1')}>Cambiar a 2027-1</button>}
      </div>}
      <form className="uc-lookup-form" aria-busy={loading} onSubmit={(event) => { event.preventDefault(); void search(); }}>
        <div className="uc-term-picker">
          <label htmlFor={semesterSelect}>Semestre</label>
          <select id={semesterSelect} className="compact-select" value={activeSemester} disabled={loading || importing}
            onChange={(event) => onSemesterChange(event.target.value)}>
            {scheduleTerms.map(({ id, label }) => <option key={id} value={id} disabled={!isAvailableSemester(id, remoteAvailable)}>{label}</option>)}
          </select>
        </div>
        <CourseAutocomplete label={local ? 'Sigla, nombre o NRC' : 'Sigla en BuscaCursos'} value={code} inputRef={lookupInput}
          placeholder={local ? 'Ej. IIC22, MAT1610' : 'IEE2103'} catalog={localCatalog} required={!local} disabled={loading} multipleQueries={local}
          onChange={changeCode} onSelect={({ course, section }) => {
            const selected = code.slice(0, code.lastIndexOf(',') + 1);
            changeCode((selected ? selected + ' ' : '') + (section?.nrc ?? course.sigla));
          }} />
        <button className="primary-button" type="submit" disabled={loading}>
          <Search size={15} aria-hidden="true" />{loading ? 'Buscando…' : local ? 'Buscar en catálogo local' : 'Buscar en BuscaCursos'}
        </button>
      </form>
      {local && <p className="grade-sheet-help">{activeSemester === '2026-2'
        ? 'Catálogo local consolidado por escuela y sigla. La búsqueda general de Ingeniería se complementó con capturas por departamento.'
        : activeSemester === '2026-3' ? 'Catálogo presencial de 2026 TAV.'
          : 'Catálogo local por escuela y sigla. Incluye las capturas por departamento de Ingeniería.'}</p>}
      {loading && <p className="uc-inline-status" role="status">Consultando la oferta de secciones…</p>}
      {local && localCatalog.status === 'loading' && <p role="status">Cargando catálogo local…</p>}
      {local && localCatalog.status === 'error' && <p role="alert">No se pudo cargar el catálogo local.</p>}
      {error && <p className="uc-inline-error" role="alert">{error}</p>}
      {source && <div className="uc-lookup-form" role="group" aria-label="Filtros de secciones">
        {options.areas.length > 0 && <label>Área FG<select value={area} onChange={(event) => setArea(event.target.value)}>
          <option value="">Todas</option>{options.areas.map((option) => <option key={option}>{option}</option>)}
        </select></label>}
        <label>Campus<select value={campus} onChange={(event) => setCampus(event.target.value)}>
          <option value="">Todos</option>{options.campuses.map((option) => <option key={option}>{option}</option>)}
        </select></label>
        {options.schools.length > 0 && <label>Escuela<select value={school} onChange={(event) => setSchool(event.target.value)}>
          <option value="">Todas</option>{options.schools.map((option) => <option key={option}>{option}</option>)}
        </select></label>}
        {options.formats.length > 0 && <label>Formato<select value={format} onChange={(event) => setFormat(event.target.value)}>
          <option value="">Todos</option>{options.formats.map((option) => <option key={option}>{option}</option>)}
        </select></label>}
        <label>Profesor<input value={professor} list={professorList} onChange={(event) => setProfessor(event.target.value)} placeholder="Nombre del profesor" /></label>
        <datalist id={professorList}>{professorSuggestions.map((option) => <option key={option} value={option} />)}</datalist>
        <label><input type="checkbox" checked={completeOnly} onChange={(event) => setCompleteOnly(event.target.checked)} /> Horario completo</label>
      </div>}
      {activeResults && <>
        <p className="grade-sheet-help" role="status">{visibleCount
          ? `${visibleCount} de ${sectionCount} ${sectionNoun(sectionCount)} · ${visibleByCourse.length} ${visibleByCourse.length === 1 ? 'curso' : 'cursos'}`
          : 'No hay secciones que coincidan con la búsqueda y los filtros.'}</p>
        <div className="uc-lookup-results">
          {visibleByCourse.slice(0, resultLimit).map(({ course, visible }) => {
            const existing = courses.find((item) => item.code === course.sigla);
            return <article className="uc-course" key={course.sigla}>
              <header>
                <div><strong>{course.sigla} · {course.nombre}</strong><small>{visible.length} de {course.secciones.length} {sectionNoun(course.secciones.length)}</small></div>
                <button type="button" className="ghost-button" onClick={() => onChoose(catalogScheduleCourse(course))}>Agregar curso completo</button>
              </header>
              {visible.map((section) => {
                const courseWithSection = toScheduleCourse(course, section);
                const [entry] = courseWithSection.sections;
                return <div className="uc-section-row" key={section.nrc}>
                  <div>
                    <strong>NRC {section.nrc}{section.seccion && ' · Sección ' + section.seccion}</strong>
                    <small>{sectionDetails(entry)} · {entry.credits} cr</small>
                    {(section.formato || section.areaFg) && <small>{[section.formato, section.areaFg].filter(Boolean).join(' · ')}</small>}
                    {section.modulos.length > 0 && <small>{section.modulos.map(({ tipo, modulos, sala }) => [tipo, modulos, sala].filter(Boolean).join(' ')).join(' / ')}</small>}
                  </div>
                  <button type="button" className="ghost-button" onClick={() => onChoose(courseWithSection)}>
                    {existing?.sections.some(({ nrc }) => nrc === section.nrc) ? 'Actualizar' : 'Agregar'}
                  </button>
                </div>;
              })}
            </article>;
          })}
        </div>
        {visibleByCourse.length > resultLimit && <button type="button" className="ghost-button"
          onClick={() => setResultLimit((limit) => limit + 30)}>Mostrar 30 cursos más</button>}
      </>}
    </section>
  );
}

function SectionForm({ course, nrc, defaultCredits, onClose, onSave }: {
  course: ScheduleCourse;
  nrc?: string;
  defaultCredits?: number;
  onClose: () => void;
  onSave: (section: ScheduleSection) => void;
}) {
  const existing = course.sections.find((section) => section.nrc === nrc);
  const [number, setNumber] = useState(existing?.number ?? '');
  const [nrcValue, setNrc] = useState(existing?.nrc ?? '');
  const [professor, setProfessor] = useState(existing?.professor ?? '');
  const [campus, setCampus] = useState(existing?.campus ?? '');
  const [credits, setCredits] = useState(String(existing?.credits ?? defaultCredits ?? ''));
  const [meetings, setMeetings] = useState<ScheduleMeeting[]>(existing?.meetings.length ? existing.meetings : [emptyMeeting]);
  const [error, setError] = useState('');

  const updateMeeting = (index: number, values: Partial<ScheduleMeeting>) => {
    setMeetings((current) => current.map((item, position) => position === index ? { ...item, ...values } : item));
  };

  return (
    <form className="uc-section-form" onSubmit={(event) => {
      event.preventDefault();
      const id = nrcValue.trim();
      if (!/^\d+$/.test(id)) { setError('Ingresa un NRC numérico.'); return; }
      if (course.sections.some((section) => section.nrc === id && section.nrc !== nrc)) { setError('Ya existe una sección con ese NRC.'); return; }
      const invalid = meetings.findIndex((meeting) => !parseUcModules(meeting.modules));
      if (invalid >= 0) { setError('Revisa los módulos de la actividad ' + (invalid + 1) + '.'); return; }
      onSave({
        nrc: id, number: number.trim(), professor: professor.trim(), campus: campus.trim(), credits: Number(credits),
        source: existing?.nrc === id ? existing.source : undefined,
        excluded: existing?.excluded,
        meetings: meetings.map((meeting) => ({ ...meeting, modules: meeting.modules.trim().toUpperCase(), room: meeting.room.trim() })),
      });
    }}>
      <div className="uc-section-fields">
        <label>NRC<input value={nrcValue} onChange={(event) => setNrc(event.target.value)} inputMode="numeric" required /></label>
        <label>Sección<input value={number} onChange={(event) => setNumber(event.target.value)} placeholder="1" /></label>
        <label>Créditos<input type="number" min="0" step="1" value={credits} onChange={(event) => setCredits(event.target.value)} required /></label>
        <label>Profesor<input value={professor} onChange={(event) => setProfessor(event.target.value)} /></label>
        <label>Campus<input value={campus} onChange={(event) => setCampus(event.target.value)} /></label>
      </div>
      {meetings.map((meeting, index) => (
        <div className="uc-meeting" key={index}>
          <label>Actividad<select value={meeting.type} onChange={(event) => updateMeeting(index, { type: event.target.value as ScheduleMeeting['type'] })}>
            {activityTypes.map((type) => <option key={type}>{type}</option>)}
          </select></label>
          <label>Módulos UC<input value={meeting.modules} placeholder="L-W-V:1" required onChange={(event) => updateMeeting(index, { modules: event.target.value })} /></label>
          <label>Sala<input value={meeting.room} onChange={(event) => updateMeeting(index, { room: event.target.value })} /></label>
          {meetings.length > 1 && <button type="button" className="icon-button danger-button" aria-label={'Quitar actividad ' + (index + 1)}
            onClick={() => setMeetings((current) => current.filter((_, position) => index !== position))}><Trash2 size={14} /></button>}
        </div>
      ))}
      <p className="grade-sheet-help">Separa los bloques con punto y coma. Usa M:ALM si una actividad ocupa el almuerzo.</p>
      {error && <p className="uc-inline-error" role="alert">{error}</p>}
      <div className="uc-form-buttons">
        <button className="ghost-button" type="button" onClick={() => setMeetings((current) => [...current, emptyMeeting])}><Plus size={14} /> Agregar actividad</button>
        <button className="ghost-button" type="button" onClick={onClose}>Cancelar</button>
        <button className="primary-button" type="submit">Guardar sección</button>
      </div>
    </form>
  );
}

function ScheduleWeek({ selection }: { selection: SelectedSection[] }) {
  const cells = new Map<string, { course: string; details: string; room: string; type: ScheduleActivity }[]>();
  for (const item of selection) {
    for (const block of item.blocks) {
      const key = block.day + block.module;
      const list = cells.get(key) ?? [];
      list.push({ course: item.course.code, details: sectionDetails(item.section), room: block.room, type: block.type });
      cells.set(key, list);
    }
  }

  return <>
    <ul className="uc-activity-legend" aria-label="Colores por actividad">
      {activityTypes.map((type) => <li key={type}>
        <span aria-hidden="true" style={{ backgroundColor: activityPalette[type].hex }} />{type}
      </li>)}
    </ul>
    <div className="grade-sheet-scroll uc-week-scroll" role="region" aria-label="Horario semanal por módulos" tabIndex={0}>
    <table className="grade-sheet uc-week" aria-label="Combinación semanal por módulo">
      <thead><tr><th scope="col">Hora</th>{ucDays.map(({ code, name }) => <th key={code} scope="col">{name}</th>)}</tr></thead>
      <tbody>{ucModules.map(({ code, start, end }) => (
        <tr className={code === 'ALM' ? 'uc-lunch' : ''} key={code}>
          <th scope="row"><strong>{start}</strong><small>{code === 'ALM' ? 'Almuerzo' : 'Módulo ' + code}</small></th>
          {ucDays.map((day) => {
            const events = cells.get(day.code + code) ?? [];
            const overlap = events.length > 1;
            return <td key={day.code} className={overlap ? 'uc-week-overlap' : undefined}>
              {overlap && <small className="uc-overlap-label">Tope</small>}
              {events.map((event, index) => (
                <div className="uc-week-event" key={index}
                  style={{ '--uc-activity-color': activityPalette[event.type].hex } as CSSProperties}
                  title={[event.course, event.type, event.room, event.details, start + '–' + end].filter(Boolean).join(' · ')}>
                  <strong>{event.course}</strong><small>{event.type}{event.room && ' · ' + event.room}</small>
                  <small className="uc-week-details">{event.details}</small>
                </div>
              ))}
            </td>;
          })}
        </tr>
      ))}</tbody>
    </table>
    </div>
  </>;
}

function ExportControls({ selection, onSend }: { selection: SelectedSection[]; onSend: SendSchedule }) {
  const [from, setFrom] = useState(() => scheduleDateKey(new Date()));
  const [to, setTo] = useState(() => {
    const next = new Date();
    next.setDate(next.getDate() + 6);
    return scheduleDateKey(next);
  });
  const [error, setError] = useState('');

  return (
    <form className="uc-export" onSubmit={(event) => {
      event.preventDefault();
      setError('');
      try {
        const { events, skippedHolidays } = projectScheduleEvents(selection, from, to);
        if (!events.length) {
          const names = skippedHolidays.map(([date, name]) => `${date} · ${name}`).join(', ');
          setError(names ? `Las clases de ese intervalo coinciden con feriados y se omitieron (${names}).` : 'La opción no tiene clases dentro de esas fechas.');
          return;
        }
        onSend(events, from, to);
      } catch (issue) {
        setError(issue instanceof Error && issue.message.startsWith('Elige') ? issue.message : 'No se pudo guardar el horario en este navegador.');
      }
    }}>
      <label>Desde<input type="date" value={from} onChange={(event) => setFrom(event.target.value)} required /></label>
      <label>Hasta<input type="date" value={to} min={from} onChange={(event) => setTo(event.target.value)} required /></label>
      <button className="primary-button" type="submit"><CalendarPlus size={15} /> Enviar al Calendario</button>
      <p className="grade-sheet-help">Se repiten los bloques cada semana y se omiten los feriados nacionales recurrentes del calendario de Chile. Se actualizan las clases que este generador envió en esas fechas.</p>
      {error && <p className="uc-inline-error" role="alert">{error}</p>}
    </form>
  );
}
