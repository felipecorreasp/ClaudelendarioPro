import { ChevronDown, ChevronRight, Eye, FileImage, ImagePlus, Maximize2, Minimize2, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent, Dispatch, SetStateAction } from 'react';
import { CourseReviewsLink } from '@/components/CourseReviewsLink';
import { CurriculumImportDialog } from './curriculum/CurriculumImportDialog';
import { SemesterBoard } from './curriculum/SemesterBoard';
import { moveCurriculumCourse } from './curriculum/moveCurriculumCourse';
import { mergeCurriculumImport, mergeCurriculumPdf } from './curriculum/curriculumImport';
import type { CurriculumRecord } from './curriculum/curriculumImport';
import { readStoredValue, writeStoredValue } from '@/lib/storage';
import { creditWeightedAverage, normalizeUniversityGrade, universitySemesters as semesters } from '@/lib/universityGrades';
import type { CurriculumBlock, CurriculumCourse, CurriculumStatus } from '@/types';

type CurriculumView = 'table' | 'semesters' | 'reference';

type NewCourseForm = Pick<CurriculumCourse, 'sigla' | 'name' | 'credits' | 'status' | 'note' | 'semester' | 'block'>;

const blockLabels: Record<CurriculumBlock, string> = {
  common: 'Plan Común y Fundamentos de Ingeniería',
  major: 'Major en Ingeniería Eléctrica (M233)',
  minor: 'Minor de Amplitud en Ingeniería Industrial (N200)',
  ofg: 'Formación General (OFG)',
  title: 'Cursos Título',
  requirements: 'Requisitos Adicionales y Prácticas',
};

const blockShortLabels: Record<CurriculumBlock, string> = { common: 'Plan Común', major: 'Major', minor: 'Minor', ofg: 'OFG', title: 'Título', requirements: 'Requisitos' };
const blockColors: Record<CurriculumBlock, string> = { common: '#8eb9e5', major: '#e19a8f', minor: '#b9d8bd', ofg: '#dec07b', title: '#bba8df', requirements: '#a9aaad' };
const statuses: CurriculumStatus[] = ['Cursado', 'En curso', 'Pendiente'];
const defaultForm: NewCourseForm = { sigla: '', name: '', credits: 10, status: 'Pendiente', note: '', semester: '2027-1', block: 'common' };

function curriculumSemesters(courses: CurriculumCourse[]) {
  return [...new Set([...semesters, ...courses.map(({ semester }) => semester)])].sort();
}

export function CurriculumMap({ courses, academicCourseIds, onCoursesChange }: {
  courses: CurriculumCourse[];
  academicCourseIds: ReadonlySet<string>;
  onCoursesChange: Dispatch<SetStateAction<CurriculumCourse[]>>;
}) {
  const [view, setView] = useState<CurriculumView>('table');
  const panelRef = useRef<HTMLDivElement>(null);
  const openingFullscreen = useRef(false);
  const [nativeFullscreen, setNativeFullscreen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const fullView = nativeFullscreen || expanded;
  const [filter, setFilter] = useState<'Todos' | CurriculumStatus>('Todos');
  const [search, setSearch] = useState('');
  const [openBlocks, setOpenBlocks] = useState<Record<CurriculumBlock, boolean>>({ common: true, major: true, minor: true, ofg: false, title: false, requirements: false });
  const [editingId, setEditingId] = useState<string | null>(null);
  const closeEditor = useCallback(() => setEditingId(null), []);
  const [showAdd, setShowAdd] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [importNotice, setImportNotice] = useState('');
  const [newCourse, setNewCourse] = useState<NewCourseForm>(defaultForm);
  const [referenceImage, setReferenceImage] = useState(() => readStoredValue('claudelendario-curriculum-reference', ''));
  const [referenceUrl, setReferenceUrl] = useState('');

  useEffect(() => {
    const panel = panelRef.current;
    const syncFullscreen = () => setNativeFullscreen(document.fullscreenElement === panel);
    document.addEventListener('fullscreenchange', syncFullscreen);
    return () => {
      document.removeEventListener('fullscreenchange', syncFullscreen);
      if (panel && document.fullscreenElement === panel) void document.exitFullscreen().catch(() => {});
    };
  }, []);

  useEffect(() => {
    if (!expanded) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented && !panelRef.current?.querySelector('dialog[open], .course-editor')) {
        setExpanded(false);
      }
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [expanded]);

  async function toggleFullView() {
    const panel = panelRef.current;
    if (!panel || openingFullscreen.current) return;
    if (document.fullscreenElement === panel) {
      await document.exitFullscreen().catch(() => {});
      return;
    }
    if (expanded) { setExpanded(false); return; }
    if (document.fullscreenEnabled && panel.requestFullscreen) {
      openingFullscreen.current = true;
      try {
        await panel.requestFullscreen();
        return;
      } catch {
        if (!panel.isConnected) return;
      } finally {
        openingFullscreen.current = false;
      }
    }
    setExpanded(true);
  }

  const updateCourse = <K extends keyof CurriculumCourse>(id: string, key: K, value: CurriculumCourse[K]) =>
    onCoursesChange((current) => current.map((course) => course.id === id ? { ...course, [key]: value } : course));
  const deleteCourse = (id: string) => onCoursesChange((current) => current.filter((course) => course.id !== id));
  const filteredCourses = useMemo(() => courses.filter((course) => (filter === 'Todos' || course.status === filter) && `${course.sigla} ${course.name}`.toLowerCase().includes(search.toLowerCase())), [courses, filter, search]);
  const academicCourses = courses.filter((course) => academicCourseIds.has(course.id));
  const plannedCourses = courses.filter((course) => !course.outsidePlan);
  const completedCredits = plannedCourses.filter((course) => course.status === 'Cursado').reduce((sum, course) => sum + course.credits, 0);
  const totalCredits = plannedCourses.reduce((sum, course) => sum + course.credits, 0);
  const pga = creditWeightedAverage(academicCourses.map((course) => ({
    credits: course.credits, grade: normalizeUniversityGrade(course.note),
  })));

  const toggleBlock = (block: CurriculumBlock) => setOpenBlocks((current) => ({ ...current, [block]: !current[block] }));
  const addCourse = () => {
    if (!newCourse.sigla.trim() || !newCourse.name.trim()) return;
    const course = { ...newCourse, id: `custom-${Date.now()}`, sigla: newCourse.sigla.trim().toUpperCase(), name: newCourse.name.trim(), credits: Number(newCourse.credits) || 0 };
    onCoursesChange((current) => [...current, course]);
    setNewCourse(defaultForm);
    setShowAdd(false);
  };
  const uploadReference = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => { const result = typeof reader.result === 'string' ? reader.result : ''; setReferenceImage(result); writeStoredValue('claudelendario-curriculum-reference', result); };
    reader.readAsDataURL(file);
  };
  const saveReferenceUrl = () => { if (!referenceUrl.trim()) return; setReferenceImage(referenceUrl.trim()); writeStoredValue('claudelendario-curriculum-reference', referenceUrl.trim()); setReferenceUrl(''); };

  return <div ref={panelRef} className={`curriculum-content${expanded ? ' curriculum-expanded' : ''}`}>
    <div className="curriculum-topbar">
      <div><span className="eyebrow">PLAN DE ESTUDIOS</span><h2>Malla curricular</h2><p>Actualiza tu avance y mantén tu ruta completa a la vista.</p></div>
      <div className="curriculum-import-actions">
        <button className="ghost-button" type="button" aria-pressed={fullView} onClick={() => void toggleFullView()}>
          {fullView ? <Minimize2 size={16} aria-hidden="true" /> : <Maximize2 size={16} aria-hidden="true" />}
          {fullView ? 'Salir de vista completa' : 'Vista completa'}
        </button>
        <button className="ghost-button" type="button" onClick={() => { setShowImport(true); setImportNotice(''); }}>
          <Upload size={16} aria-hidden="true" /> Importar malla
        </button>
        <button className="primary-button" type="button" onClick={() => setShowAdd(true)}><Plus size={16} />Agregar ramo</button>
      </div>
    </div>
    <div className="curriculum-import-notice" role="status">{importNotice}</div>
    <div className="curriculum-summary"><div><span>Créditos cursados</span><strong>{completedCredits} <small>/ {totalCredits}</small></strong><small>aprobados / total del plan</small></div><div><span>PGA</span><strong>{pga ? pga.toFixed(2) : '—'}</strong><small>ponderado por créditos</small></div>{(['common', 'major', 'minor', 'ofg', 'title'] as CurriculumBlock[]).map((block) => <div className="block-counter" key={block}><span>{blockShortLabels[block]}</span><strong>{plannedCourses.filter((course) => course.block === block && course.status === 'Cursado').length}<small> / {plannedCourses.filter((course) => course.block === block).length}</small></strong><i style={{ background: blockColors[block] }} /></div>)}</div>
    <div className="curriculum-viewbar"><div className="curriculum-viewtoggle"><button className={view === 'table' ? 'curriculum-view-active' : ''} onClick={() => setView('table')}><Eye size={15} />Vista Tabla</button><button className={view === 'semesters' ? 'curriculum-view-active' : ''} onClick={() => setView('semesters')}><ChevronDown size={15} />Vista Semestres</button><button className={view === 'reference' ? 'curriculum-view-active' : ''} onClick={() => setView('reference')}><FileImage size={15} />Imagen de Referencia</button></div>{view !== 'reference' && <div className="curriculum-filters"><div className="search-field"><Search size={14} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar sigla o curso" /></div><div className="status-filter">{(['Todos', ...statuses.filter((status) => status !== 'En curso')] as const).map((status) => <button key={status} className={filter === status ? 'status-filter-active' : ''} onClick={() => setFilter(status)}>{status}</button>)}</div></div>}</div>
    {view === 'table' && <TableView courses={filteredCourses} openBlocks={openBlocks} onToggleBlock={toggleBlock} onUpdate={updateCourse} onDelete={deleteCourse} />}
    {view === 'semesters' && <SemesterBoard courses={plannedCourses} semesters={curriculumSemesters(plannedCourses)}
      blockColors={blockColors} onSelect={setEditingId} showEdgeControls={fullView}
      onMove={(id, destination) => onCoursesChange((current) => moveCurriculumCourse(current, id, destination))} />}
    {view === 'reference' && <ReferenceView image={referenceImage} url={referenceUrl} onUrlChange={setReferenceUrl} onUpload={uploadReference} onSaveUrl={saveReferenceUrl} onClear={() => { setReferenceImage(''); writeStoredValue('claudelendario-curriculum-reference', ''); }} onBack={() => setView('table')} courses={filteredCourses} openBlocks={openBlocks} onToggleBlock={toggleBlock} onUpdate={updateCourse} onDelete={deleteCourse} />}
    {showAdd && <AddCoursePanel form={newCourse} onChange={setNewCourse} onClose={() => setShowAdd(false)} onAdd={addCourse} />}
    {showImport && <CurriculumImportDialog courses={courses} onClose={() => setShowImport(false)} onImport={(imported, fromPdf) => {
      const rows = imported.map((course) => ({ ...course, id: 'custom-' + crypto.randomUUID() }));
      onCoursesChange((current) => (fromPdf ? mergeCurriculumPdf : mergeCurriculumImport)(current, rows));
      setSearch('');
      setFilter('Todos');
      setView('table');
      setOpenBlocks((current) => ({ ...current, common: true }));
      setShowImport(false);
      setImportNotice(rows.length === 1 ? 'Se importó 1 ramo.' : `Se importaron ${rows.length} ramos.`);
    }} />}
    {editingId && <CourseEditor course={courses.find((course) => course.id === editingId)} onChange={updateCourse} onClose={closeEditor} />}
  </div>;
}

function TableView({ courses, openBlocks, onToggleBlock, onUpdate, onDelete }: {
  courses: CurriculumRecord[];
  openBlocks: Record<CurriculumBlock, boolean>;
  onToggleBlock: (block: CurriculumBlock) => void;
  onUpdate: <K extends keyof CurriculumCourse>(id: string, key: K, value: CurriculumCourse[K]) => void;
  onDelete: (id: string) => void;
}) {
  const options = curriculumSemesters(courses);
  return <div className="curriculum-table-wrap">
    <div className="curriculum-table">
      <div className="curriculum-table-header"><span>Sigla</span><span>Curso</span><span>Créditos</span><span>Estado</span><span>Nota</span><span>Semestre</span><span /></div>
      {(Object.keys(blockLabels) as CurriculumBlock[]).map((block) => {
        const blockCourses = courses.filter((course) => course.block === block);
        return <div className="curriculum-block" key={block}>
          <button className="curriculum-block-header" onClick={() => onToggleBlock(block)}>
            <span className="block-heading"><i style={{ background: blockColors[block] }} /><strong>{blockLabels[block]}</strong><small>{blockCourses.length} ramos</small></span>
            {openBlocks[block] ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
          </button>
          {openBlocks[block] && blockCourses.map((course) => <div className="curriculum-table-row" key={course.id}>
            <input className="table-input table-code" value={course.sigla} onChange={(event) => onUpdate(course.id, 'sigla', event.target.value)} />
            <div className="curriculum-course-name">
              <input className="table-input table-name" value={course.name} onChange={(event) => onUpdate(course.id, 'name', event.target.value)} />
              {course.outsidePlan && <small>Historial · fuera del plan</small>}
              {course.prerequisites && <small>Prerrequisitos · {course.prerequisites}</small>}
            </div>
            <input className="table-input table-credits" type="number" min="0" value={course.credits} onChange={(event) => onUpdate(course.id, 'credits', Number(event.target.value))} />
            <select className={`table-select status-${course.status.toLowerCase().replace(' ', '-')}`} value={course.status}
              onChange={(event) => onUpdate(course.id, 'status', event.target.value as CurriculumStatus)}>
              {statuses.map((status) => <option key={status}>{status}</option>)}
            </select>
            <input className="table-input table-note" value={course.note} onChange={(event) => onUpdate(course.id, 'note', event.target.value)} placeholder="— / A" />
            <select className="table-select table-semester" value={course.semester} onChange={(event) => onUpdate(course.id, 'semester', event.target.value)}>
              {options.map((semester) => <option key={semester}>{semester}</option>)}
            </select>
            <div className="curriculum-row-actions">
              <CourseReviewsLink code={course.sigla} />
              <button className="table-delete" onClick={() => onDelete(course.id)} title="Eliminar ramo"><Trash2 size={14} /></button>
            </div>
          </div>)}
        </div>;
      })}
    </div>
    {courses.length === 0 && <div className="empty-state">No hay ramos que coincidan con tu búsqueda.</div>}
    <p className="table-hint">Los cambios se guardan automáticamente. Puedes escribir <b>A</b> para requisitos aprobados sin nota numérica.</p>
  </div>;
}

function CourseEditor({ course, onChange, onClose }: {
  course?: CurriculumRecord;
  onChange: <K extends keyof CurriculumCourse>(id: string, key: K, value: CurriculumCourse[K]) => void;
  onClose: () => void;
}) {
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    const element = panel.current;
    if (!element) return;
    const closeOutside = (event: PointerEvent) => {
      if (!event.composedPath().includes(element)) onClose();
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) onClose();
    };
    document.addEventListener('pointerdown', closeOutside, true);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside, true);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [course?.id, onClose]);

  if (!course) return null;
  return <section className="course-editor" role="dialog" aria-label={`Editar ${course.sigla}`} ref={panel}>
    <div>
      <span className="eyebrow">EDICIÓN RÁPIDA</span><h3>{course.sigla}</h3>
      <button type="button" aria-label="Cerrar edición" onClick={onClose}><X size={15} /></button>
    </div>
    <label>Estado<select value={course.status} onChange={(event) => onChange(course.id, 'status', event.target.value as CurriculumStatus)}>
      {statuses.map((status) => <option key={status}>{status}</option>)}
    </select></label>
    <label>Nota<input value={course.note} onChange={(event) => onChange(course.id, 'note', event.target.value)} placeholder="6.5 o A" /></label>
    <label>Semestre<select value={course.semester} onChange={(event) => onChange(course.id, 'semester', event.target.value)}>
      {curriculumSemesters([course]).map((semester) => <option key={semester}>{semester}</option>)}
    </select></label>
    {course.prerequisites && <p className="curriculum-course-prerequisites">Prerrequisitos · {course.prerequisites}</p>}
  </section>;
}

function AddCoursePanel({ form, onChange, onClose, onAdd }: { form: NewCourseForm; onChange: (form: NewCourseForm) => void; onClose: () => void; onAdd: () => void }) { return <div className="add-course-panel"><div className="add-course-heading"><div><span className="eyebrow">NUEVO RAMO</span><h3>Agregar a tu malla</h3></div><button onClick={onClose}><X size={16} /></button></div><div className="add-course-grid"><label>Sigla<input value={form.sigla} onChange={(event) => onChange({ ...form, sigla: event.target.value })} placeholder="MAT0000" /></label><label>Curso<input value={form.name} onChange={(event) => onChange({ ...form, name: event.target.value })} placeholder="Nombre del ramo" /></label><label>Créditos<input type="number" min="0" value={form.credits} onChange={(event) => onChange({ ...form, credits: Number(event.target.value) })} /></label><label>Bloque<select value={form.block} onChange={(event) => onChange({ ...form, block: event.target.value as CurriculumBlock })}>{(Object.keys(blockLabels) as CurriculumBlock[]).map((block) => <option key={block} value={block}>{blockShortLabels[block]}</option>)}</select></label><label>Estado<select value={form.status} onChange={(event) => onChange({ ...form, status: event.target.value as CurriculumStatus })}>{statuses.map((status) => <option key={status}>{status}</option>)}</select></label><label>Semestre<select value={form.semester} onChange={(event) => onChange({ ...form, semester: event.target.value })}>{semesters.map((semester) => <option key={semester}>{semester}</option>)}</select></label></div><div className="add-course-actions"><button className="ghost-button" onClick={onClose}>Cancelar</button><button className="primary-button" onClick={onAdd}><Plus size={15} />Agregar ramo</button></div></div>; }

function ReferenceView({ image, url, onUrlChange, onUpload, onSaveUrl, onClear, onBack, courses, openBlocks, onToggleBlock, onUpdate, onDelete }: { image: string; url: string; onUrlChange: (value: string) => void; onUpload: (event: ChangeEvent<HTMLInputElement>) => void; onSaveUrl: () => void; onClear: () => void; onBack: () => void; courses: CurriculumCourse[]; openBlocks: Record<CurriculumBlock, boolean>; onToggleBlock: (block: CurriculumBlock) => void; onUpdate: <K extends keyof CurriculumCourse>(id: string, key: K, value: CurriculumCourse[K]) => void; onDelete: (id: string) => void }) { return <div className="reference-view"><div className="reference-header"><div><span className="eyebrow">CONSULTA VISUAL</span><h3>Imagen oficial + tabla editable</h3><p>Consulta la referencia y actualiza los ramos sin cambiar de vista.</p></div><button className="ghost-button" onClick={onBack}>Volver a tabla</button></div><div className="reference-layout"><div className="reference-pane">{image ? <div className="reference-image-wrap"><img src={image} alt="Malla curricular de referencia" /><button className="reference-clear" onClick={onClear}><Trash2 size={14} />Quitar imagen</button></div> : <div className="reference-empty"><div className="reference-empty-icon"><ImagePlus size={25} /></div><strong>Aún no tienes una imagen guardada</strong><p>Sube una captura desde tu computador o pega una URL para verla aquí.</p><label className="primary-button"><Upload size={15} />Subir imagen<input type="file" accept="image/*" onChange={onUpload} hidden /></label><div className="reference-url"><input value={url} onChange={(event) => onUrlChange(event.target.value)} placeholder="https://..." /><button className="ghost-button" onClick={onSaveUrl}>Guardar URL</button></div></div>}</div><div className="reference-table-side"><div className="reference-table-title"><strong>Tabla rápida</strong><span>{courses.length} ramos visibles</span></div><TableView courses={courses} openBlocks={openBlocks} onToggleBlock={onToggleBlock} onUpdate={onUpdate} onDelete={onDelete} /></div></div></div>; }
