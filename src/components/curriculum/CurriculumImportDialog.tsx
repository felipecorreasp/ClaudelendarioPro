import { Upload, X } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { curriculumWorkbookText, parseCurriculumImport, parseCurriculumPdfRows, planCurriculumImport, planCurriculumPdf, separators } from './curriculumImport';
import { readGradeWorkbook } from '@/lib/gradeWorkbook';
import type { CurriculumCategory } from '@/types';
import { findCategory, uncategorized } from './curriculumCategories';
import type { CurriculumRecord, Format, ImportCourse } from './curriculumImport';
import { CurriculumEditablePreview } from './CurriculumEditablePreview';
import type { EditableCourse } from './CurriculumEditablePreview';
import { parseSemesterCodes } from './curriculumPdfGrid';
import type { PdfGridCourse } from './curriculumPdfGrid';
import './curriculumImport.css';

const example = '2026-1 / MAT1620 / Cálculo II / 10 / Cursado / 6,4 / MAT1610 / Plan Común';
const header = 'SEMESTRE / SIGLA / NOMBRE / CRÉDITOS / ESTADO / NOTA / PRERREQUISITOS / CATEGORÍA';
const labels = new Map<Format, string>([...separators.map(({ id, label }) => [id, label] as const), ['json', 'JSON']]);

async function readPdfImport(file: File, signal: AbortSignal) {
  if (await file.slice(0, 5).text() !== '%PDF-') throw new Error('El archivo no es un PDF válido.');
  const tail = await file.slice(-192_000).text();
  const attachment = tail.match(/% CLAUDELENDARIO-MALLA-V1\r?\n\d+ 0 obj\r?\n[^\r\n]+\r?\nstream\r?\n([\s\S]*?)\r?\nendstream/);
  if (attachment) return { kind: 'compatible' as const, rows: parseCurriculumPdfRows(JSON.parse(attachment[1])) };
  signal.throwIfAborted();
  const { readCurriculumPdfGrid } = await import('./readCurriculumPdfGrid');
  const rows = await readCurriculumPdfGrid(file, signal);
  return { kind: 'grid' as const, rows };
}

function editableGridRows(rows: PdfGridCourse[], existing: CurriculumRecord[] = []): EditableCourse[] {
  return rows.map((row, id) => {
    const previous = existing.find((course) => course.sigla.toUpperCase() === row.sigla && course.semester === row.semester);
    return {
      id, group: row.column ? `Sem ${row.column}${row.semester ? ' · ' + row.semester : ''}` : row.semester,
      semester: row.semester, sigla: row.sigla, name: row.name || previous?.name || '',
      credits: row.credits || (previous ? String(previous.credits) : ''), status: 'Pendiente',
    };
  });
}

async function readImportFile(file: File) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

export function CurriculumImportDialog({ courses, categories, onClose, onImport }: {
  courses: CurriculumRecord[];
  categories: CurriculumCategory[];
  onClose: () => void;
  onImport: (courses: ImportCourse[], fromPdf: boolean) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const readVersion = useRef(0);
  const pdfRead = useRef<AbortController | null>(null);
  const textInput = useRef<HTMLTextAreaElement>(null);
  const id = useId();
  const [advanced, setAdvanced] = useState(false);
  const [text, setText] = useState('');
  const [fileName, setFileName] = useState('');
  const [reading, setReading] = useState(false);
  const [fileError, setFileError] = useState('');
  const [format, setFormat] = useState<Format | 'auto'>('auto');
  const [editable, setEditable] = useState<{ kind: 'grid' | 'compatible' | 'codes'; rows: EditableCourse[] } | null>(null);
  const [codesMode, setCodesMode] = useState(false);
  const [pdfFallback, setPdfFallback] = useState(false);

  useEffect(() => {
    const node = dialog.current;
    const version = readVersion;
    const reading = pdfRead;
    node?.showModal();
    return () => {
      version.current++;
      reading.current?.abort();
      node?.close();
    };
  }, []);

  const automaticFormat = /\.(json|xlsx|xls)$/i.test(fileName) ? 'json' : 'auto';
  const detected = useMemo(() => parseCurriculumImport(text, automaticFormat), [text, automaticFormat]);
  const result = useMemo(() => format === 'auto' ? detected : parseCurriculumImport(text, format), [text, format, detected]);
  const reviewed = useMemo(() => editable && parseCurriculumImport(JSON.stringify(editable.rows.map((course) => ({
    semestre: course.semester, sigla: course.sigla, nombre: course.name, creditos: course.credits,
    estado: course.status, nota: course.note, prerrequisitos: course.prerequisites, bloque: course.block, categoria: course.categoryName,
  }))), 'json'), [editable]);
  const compatible = editable?.kind === 'compatible';
  const rows = useMemo(() => editable ? (reviewed?.issues.length ? [] : reviewed?.rows.map(({ course }) => course) ?? [])
    : result.rows.map(({ course }) => course), [editable, reviewed, result]);
  const issues = editable ? reviewed?.issues ?? [] : codesMode ? [] : result.issues;
  const preview = useMemo(() => (compatible ? planCurriculumPdf : planCurriculumImport)(courses, rows), [courses, compatible, rows]);
  const conflicts = preview.filter(({ conflict }) => conflict);
  const updateCount = preview.filter(({ previous }) => previous).length;
  const canImport = rows.length > 0 && (Boolean(editable) || !codesMode) && !issues.length && !conflicts.length && !reading && !fileError;
  const detectedLabel = detected.formats.map((item) => labels.get(item)).join(' · ');

  async function upload(file?: File) {
    if (!file) return;
    const version = ++readVersion.current;
    pdfRead.current?.abort();
    const controller = new AbortController();
    pdfRead.current = controller;
    setFileError('');
    setPdfFallback(false);
    if (!/\.(csv|txt|json|pdf|xlsx|xls)$/i.test(file.name)) {
      setFileError('Elige un archivo .xlsx, .xls, .csv, .txt, .json o .pdf.');
      setReading(false);
      return;
    }
    setReading(true);
    try {
      const pdf = /\.pdf$/i.test(file.name);
      const data = pdf ? await readPdfImport(file, controller.signal) : null;
      const workbook = /\.(xlsx|xls)$/i.test(file.name);
      const contents = pdf ? '' : workbook ? curriculumWorkbookText(await readGradeWorkbook(file)) : await readImportFile(file);
      if (version !== readVersion.current) return;
      setText(contents);
      setEditable(data?.rows.length ? (data.kind === 'compatible'
        ? { kind: data.kind, rows: data.rows.map((row, id) => ({ ...row, id, group: row.semester, credits: String(row.credits) })) }
        : { kind: data.kind, rows: editableGridRows(data.rows) }) : null);
      setCodesMode(false);
      const needsFallback = data?.kind === 'grid' && !data.rows.length;
      setPdfFallback(needsFallback);
      if (needsFallback) setAdvanced(true);
      setFormat('auto');
      setFileName(file.name);
    } catch (error) {
      if (version === readVersion.current) setFileError(error instanceof Error && !(error instanceof SyntaxError) ? error.message : 'No se pudo leer el archivo.');
    } finally {
      if (version === readVersion.current) setReading(false);
    }
  }

  function selectFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    void upload(file);
  }

  function prepareCodes() {
    try {
      setEditable({ kind: 'codes', rows: editableGridRows(parseSemesterCodes(text), courses) });
      setFileName('');
      setFileError('');
      setPdfFallback(false);
    } catch (error) {
      setFileError(error instanceof Error ? error.message : 'No se pudieron leer las siglas.');
    }
  }

  return <dialog className="curriculum-import" ref={dialog} aria-labelledby={id + '-heading'} onCancel={onClose}>
    <form onSubmit={(event) => {
      event.preventDefault();
      if (canImport) onImport(editable && !compatible ? preview.map(({ course, previous }) =>
        ({ ...course, status: previous?.status ?? course.status })) : rows, compatible);
    }}>
      <div className="curriculum-import-heading">
        <h3 id={id + '-heading'}>Importar malla</h3>
        <button className="icon-button" type="button" aria-label="Cerrar" onClick={onClose}><X size={17} /></button>
      </div>
      <div className="curriculum-import-body">
        <label className="primary-button curriculum-import-file curriculum-import-primary">
          <Upload size={16} aria-hidden="true" /> Subir PDF
          <input type="file" aria-label="Subir PDF de la malla" accept=".pdf,application/pdf" onChange={selectFile} />
        </label>
        <details className="curriculum-import-advanced" open={advanced} onToggle={(event) => setAdvanced(event.currentTarget.open)}>
          <summary>Opciones avanzadas</summary>
          <p>{codesMode ? 'Pega una lista de siglas por semestre y completa los datos en la vista previa.'
            : 'Sube una planilla o pega un ramo por línea. Puedes incluir una columna Categoría o Bloque.'}</p>
          <code className="curriculum-import-format">{codesMode ? '2025-1: MAT1610, FIS1514' : header}</code>
          {!codesMode && <p>Ejemplo <code>{example}</code></p>}
          <label className="curriculum-import-source">Texto de la malla
            <textarea ref={textInput} rows={codesMode ? 4 : 6} value={text}
              placeholder={codesMode ? '2025-1: MAT1610, FIS1514' : example}
              onChange={(event) => {
                readVersion.current++;
                pdfRead.current?.abort();
                setText(event.target.value);
                setEditable(null);
                setFileName('');
                setFileError('');
                setPdfFallback(false);
                setReading(false);
              }} />
          </label>
          <div className="curriculum-import-controls">
            <label className="ghost-button curriculum-import-file">
              <Upload size={15} aria-hidden="true" /> Subir Excel, CSV, TXT o JSON
              <input aria-label="Subir archivo de malla" type="file" accept=".xlsx,.xls,.csv,.txt,.json" onChange={selectFile} />
            </label>
            {!codesMode && <label className="curriculum-import-separator">Formato
              <select value={format} disabled={Boolean(editable)} onChange={(event) => setFormat(event.target.value as Format | 'auto')}>
                <option value="auto">Automático por línea</option>
                {[...labels].map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>}
            {codesMode && <button className="ghost-button" type="button" disabled={reading} onClick={prepareCodes}>Preparar vista previa</button>}
            <button className="ghost-button" type="button" disabled={reading} onClick={() => {
              setCodesMode(!codesMode);
              setEditable(null);
              setFileError('');
              setPdfFallback(false);
              textInput.current?.focus();
            }}>{codesMode ? 'Volver al formato completo' : 'Pegar siglas por semestre'}</button>
          </div>
        </details>
        {(editable || (!codesMode && detectedLabel)) && <span className="curriculum-import-badge" role="status">Detectado: {editable
            ? editable.kind === 'grid' ? 'PDF en cuadrícula' : compatible ? 'PDF compatible' : 'Lista de siglas'
            : detectedLabel}</span>}
        {reading && <p role="status">Leyendo el archivo…</p>}
        {fileName && <p className="curriculum-import-file-name">Archivo cargado: {fileName}</p>}
        {pdfFallback && <p className="curriculum-import-errors" role="alert">No se detectaron siglas de ramos como texto seleccionable en la cuadrícula. Si es una captura, pega las siglas por semestre o sube un JSON o CSV.</p>}
        {fileError && <p className="curriculum-import-errors" role="alert">{fileError}</p>}
        {(issues.length > 0 || conflicts.length > 0) && (
          <div className="curriculum-import-errors" role="alert">
            <strong>Corrige estos datos antes de importar.</strong>
            <ul>
              {issues.map(({ position, message }, index) => <li key={index}>{position.replace('Objeto', 'Ramo')} · {message}</li>)}
              {conflicts.map(({ course }, index) => (
                <li key={'conflict-' + index}>{course.sigla} · Hay más de un ramo con esa sigla en {course.semester}.</li>
              ))}
            </ul>
          </div>
        )}
        {editable && <>
          <p>{compatible
            ? 'El PDF fija el orden y los semestres del plan. Los ramos coincidentes conservan sus notas y vínculos. El resto queda en el historial, fuera del total del plan.'
            : 'Revisa los períodos, los nombres y los créditos. Los demás ramos de tu malla se conservan.'}</p>
          <CurriculumEditablePreview rows={editable.rows} onChange={(rows) => setEditable({ ...editable, rows })} />
        </>}
        {!editable && !codesMode && preview.length > 0 && <>
          <p>Si falta la categoría, los ramos existentes conservan la suya y los nuevos quedan en Sin categoría. Los nombres nuevos se crean como categorías.</p>
          <div className="curriculum-import-preview" tabIndex={0} role="region" aria-label="Vista previa de la importación">
            <table>
              <thead><tr><th>Semestre</th><th>Sigla</th><th>Nombre</th><th>Créditos</th><th>Categoría</th><th>Estado</th><th>Nota</th><th>Prerrequisitos</th><th>Acción</th></tr></thead>
              <tbody>{preview.map(({ course, previous, conflict }, index) => {
                const imported = course.categoryName ?? course.block;
                const category = findCategory(categories, imported ?? previous?.block ?? '')?.name ?? imported ?? uncategorized.name;
                return (
                <tr key={result.rows[index]?.position ?? index}>
                  <td>{course.semester}</td><td>{course.sigla}</td><td>{course.name}</td><td>{course.credits}</td>
                  <td>{category}</td>
                  <td>{course.status ?? previous?.status ?? 'Pendiente'}</td>
                  <td>{(course.note ?? previous?.note) || '—'}</td>
                  <td>{(course.prerequisites ?? previous?.prerequisites) || '—'}</td>
                  <td>{conflict ? 'Revisar' : previous ? 'Actualizar' : 'Agregar'}</td>
                </tr>
                );
              })}</tbody>
            </table>
          </div>
        </>}
        {!editable && !codesMode && !!text.trim() && !preview.length && !issues.length && <p role="status">Agrega al menos un ramo para importar.</p>}
      </div>
      <div className="curriculum-import-footer">
        {preview.length > 0 && <span>{preview.length - updateCount - conflicts.length} nuevos · {updateCount} por actualizar</span>}
        <button className="ghost-button" type="button" onClick={onClose}>Cancelar</button>
        <button className="primary-button" type="submit" disabled={!canImport}>Importar malla</button>
      </div>
    </form>
  </dialog>;
}
