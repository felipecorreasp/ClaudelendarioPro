import { Upload, X } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { parseCurriculumImport, planCurriculumImport, separators } from './curriculumImport';
import type { CurriculumRecord, Format, ImportCourse } from './curriculumImport';
import './curriculumImport.css';

const header = 'SEMESTRE / SIGLA / NOMBRE / CRÉDITOS / ESTADO / NOTA / PRERREQUISITOS';
const labels = new Map<Format, string>([...separators.map(({ id, label }) => [id, label] as const), ['json', 'JSON']]);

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

export function CurriculumImportDialog({ courses, onClose, onImport }: {
  courses: CurriculumRecord[];
  onClose: () => void;
  onImport: (courses: ImportCourse[]) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const readVersion = useRef(0);
  const id = useId();
  const [text, setText] = useState('');
  const [fileName, setFileName] = useState('');
  const [reading, setReading] = useState(false);
  const [fileError, setFileError] = useState('');
  const [format, setFormat] = useState<Format | 'auto'>('auto');

  useEffect(() => {
    const node = dialog.current;
    const version = readVersion;
    node?.showModal();
    return () => {
      version.current++;
      node?.close();
    };
  }, []);

  const automaticFormat = /\.json$/i.test(fileName) ? 'json' : 'auto';
  const detected = useMemo(() => parseCurriculumImport(text, automaticFormat), [text, automaticFormat]);
  const result = useMemo(() => format === 'auto' ? detected : parseCurriculumImport(text, format), [text, format, detected]);
  const rows = useMemo(() => result.rows.map(({ course }) => course), [result]);
  const preview = useMemo(() => planCurriculumImport(courses, rows), [courses, rows]);
  const conflicts = preview.filter(({ conflict }) => conflict);
  const updateCount = preview.filter(({ previous }) => previous).length;
  const canImport = rows.length > 0 && !result.issues.length && !conflicts.length && !reading && !fileError;
  const detectedLabel = detected.formats.map((item) => labels.get(item)).join(' · ');

  async function upload(file?: File) {
    if (!file) return;
    const version = ++readVersion.current;
    setFileError('');
    if (!/\.(csv|txt|json)$/i.test(file.name)) {
      setFileError('Elige un archivo .csv, .txt o .json.');
      setReading(false);
      return;
    }
    setReading(true);
    try {
      const contents = await readImportFile(file);
      if (version !== readVersion.current) return;
      setText(contents);
      setFileName(file.name);
    } catch {
      if (version === readVersion.current) setFileError('No se pudo leer el archivo.');
    } finally {
      if (version === readVersion.current) setReading(false);
    }
  }

  return <dialog className="curriculum-import" ref={dialog} aria-labelledby={id + '-heading'} onCancel={onClose}>
    <form onSubmit={(event) => {
      event.preventDefault();
      if (canImport) onImport(rows);
    }}>
      <div className="curriculum-import-heading">
        <h3 id={id + '-heading'}>Importar malla desde texto</h3>
        <button className="icon-button" type="button" aria-label="Cerrar" onClick={onClose}><X size={17} /></button>
      </div>
      <div className="curriculum-import-body">
        <p>Pega un ramo por línea. Usa un semestre como <b>2026-1</b>. En JSON, usa un arreglo de objetos con estos encabezados como claves.</p>
        <code className="curriculum-import-format">{header}</code>
        <label className="curriculum-import-source">Texto de la malla
          <textarea autoFocus rows={6} value={text} placeholder="2026-1 / MAT1620 / Cálculo II / 10 / Cursado / 6,4 / MAT1610"
            onChange={(event) => {
              readVersion.current++;
              setText(event.target.value);
              setFileName('');
              setFileError('');
              setReading(false);
            }} />
        </label>
        <div className="curriculum-import-controls">
          <label className="ghost-button curriculum-import-file">
            <Upload size={15} aria-hidden="true" /> Subir .csv, .txt o .json
            <input aria-label="Subir archivo de malla" type="file" accept=".csv,.txt,.json" onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              void upload(file);
            }} />
          </label>
          <label className="curriculum-import-separator">Formato
            <select value={format} onChange={(event) => setFormat(event.target.value as Format | 'auto')}>
              <option value="auto">Automático por línea</option>
              {[...labels].map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          {detectedLabel && <span className="curriculum-import-badge" role="status">Detectado: {detectedLabel}</span>}
        </div>
        {reading && <p role="status">Leyendo el archivo…</p>}
        {fileName && <p className="curriculum-import-file-name">Archivo cargado: {fileName}</p>}
        {fileError && <p className="curriculum-import-errors" role="alert">{fileError}</p>}
        {(result.issues.length > 0 || conflicts.length > 0) && (
          <div className="curriculum-import-errors" role="alert">
            <strong>Corrige estos datos antes de importar.</strong>
            <ul>
              {result.issues.map(({ position, message }) => <li key={position}>{position} · {message}</li>)}
              {conflicts.map(({ course }, index) => (
                <li key={'conflict-' + index}>{course.sigla} · Hay más de un ramo con esa sigla en {course.semester}.</li>
              ))}
            </ul>
          </div>
        )}
        {preview.length > 0 && <>
          <p>Los ramos coincidentes se actualizan por semestre y sigla. Los nuevos se agregan a Plan Común. Si omites la nota o los prerrequisitos, se conserva el valor anterior. Si incluyes el campo vacío, se borra.</p>
          <div className="curriculum-import-preview" tabIndex={0} role="region" aria-label="Vista previa de la importación">
            <table>
              <thead><tr><th>Semestre</th><th>Sigla</th><th>Nombre</th><th>Créditos</th><th>Estado</th><th>Nota</th><th>Prerrequisitos</th><th>Acción</th></tr></thead>
              <tbody>{preview.map(({ course, previous, conflict }, index) => (
                <tr key={result.rows[index].position}>
                  <td>{course.semester}</td><td>{course.sigla}</td><td>{course.name}</td><td>{course.credits}</td><td>{course.status}</td>
                  <td>{(course.note ?? previous?.note) || '—'}</td>
                  <td>{(course.prerequisites ?? previous?.prerequisites) || '—'}</td>
                  <td>{conflict ? 'Revisar' : previous ? 'Actualizar' : 'Agregar'}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </>}
        {!!text.trim() && !preview.length && !result.issues.length && <p role="status">Agrega al menos un ramo para importar.</p>}
      </div>
      <div className="curriculum-import-footer">
        {preview.length > 0 && <span>{preview.length - updateCount - conflicts.length} nuevos · {updateCount} por actualizar</span>}
        <button className="ghost-button" type="button" onClick={onClose}>Cancelar</button>
        <button className="primary-button" type="submit" disabled={!canImport}>Importar malla</button>
      </div>
    </form>
  </dialog>;
}
