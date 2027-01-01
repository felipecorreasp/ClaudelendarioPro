import { Download, Upload, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { cellText, changeHeader, conflictingCredits, fieldsFor, hasOriginalLayout, parseSheet, setupSheet, universityPeriod } from '@/lib/gradeImport';
import type { GradeImportDefaults, ImportKind, ImportMode, ImportRow, SheetData, SheetSetup } from '@/lib/gradeImport';
import { downloadGradeTemplate, readGradeWorkbook } from '@/lib/gradeWorkbook';
import { formatGrade, levels, periodLabels } from '@/lib/schoolGrades';
import type { Level, Period } from '@/lib/schoolGrades';

interface Props {
  kind: ImportKind;
  defaults: GradeImportDefaults;
  onImport: (rows: ImportRow[], mode: ImportMode) => void;
}

export function GradeImportActions({ children, ...props }: Props & { children?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState('');
  const [downloadError, setDownloadError] = useState('');
  return (
    <div className="grade-import-actions">
      <button className="ghost-button" type="button" aria-label="Importar archivo" onClick={() => { setStatus(''); setOpen(true); }}>
        <Upload size={15} aria-hidden="true" />
        <span className="grade-import-full-label">Importar archivo</span>
        {props.kind === 'school' && <span className="school-import-short-label" aria-hidden="true">Importar</span>}
      </button>
      <button className="ghost-button" type="button" aria-label="Descargar plantilla (.xlsx)" onClick={async () => {
        setDownloadError('');
        try { await downloadGradeTemplate(props.kind); }
        catch { setDownloadError('No se pudo descargar la plantilla. Intenta de nuevo.'); }
      }}>
        <Download size={15} aria-hidden="true" />
        <span className="grade-import-full-label">Descargar plantilla (.xlsx)</span>
        {props.kind === 'school' && <span className="school-import-short-label" aria-hidden="true">Plantilla (.xlsx)</span>}
      </button>
      {children}
      {status && <small role="status">{status}</small>}
      {downloadError && <small role="alert">{downloadError}</small>}
      {open && <GradeImportDialog {...props} onClose={() => setOpen(false)} onImport={(rows, mode) => {
        props.onImport(rows, mode);
        setStatus('Importación guardada.');
        setOpen(false);
      }} />}
    </div>
  );
}

function GradeImportDialog({ kind, defaults, onImport, onClose }: Props & { onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const request = useRef({ id: 0 });
  const [fileName, setFileName] = useState('');
  const [sheets, setSheets] = useState<SheetData[]>([]);
  const [settings, setSettings] = useState<SheetSetup[]>([]);
  const [active, setActive] = useState(0);
  const [mode, setMode] = useState<ImportMode>('append');
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    const pendingRead = request.current;
    dialog?.showModal();
    return () => { pendingRead.id++; dialog?.close(); };
  }, []);

  const load = async (file: File) => {
    const readId = ++request.current.id;
    setBusy(true);
    setError('');
    setSheets([]);
    setSettings([]);
    setConfirmed(false);
    setFileName(file.name);

    try {
      const next = await readGradeWorkbook(file);
      if (readId !== request.current.id) return;
      const nextSettings = next.map((sheet) => setupSheet(kind, sheet, defaults));
      const selected = nextSettings.findIndex((setting) => setting.included);
      setSheets(next);
      setSettings(nextSettings);
      setActive(Math.max(0, selected));
      if (!next.length || next.every((sheet) => !sheet.rows.length)) setError('El archivo no contiene hojas con datos.');
    } catch (problem) {
      if (readId === request.current.id) {
        setError(problem instanceof Error && /^(El |La |Elige |La hoja )/.test(problem.message)
          ? problem.message : 'No se pudo leer el archivo. Guarda una copia como .xlsx o .csv e inténtalo de nuevo.');
      }
    } finally {
      if (readId === request.current.id) setBusy(false);
    }
  };

  const parsed = useMemo(() => sheets.map((sheet, index) => parseSheet(kind, sheet, settings[index])), [kind, sheets, settings]);
  const sheet = sheets[active];
  const setup = settings[active];
  const result = parsed[active];
  const selected = parsed.filter((_, index) => settings[index].included);
  const rows = selected.flatMap((item) => item.entries);
  const errors = selected.reduce((total, item) => total + item.errors.length, 0);
  const creditsConflict = conflictingCredits(rows);
  const canImport = rows.length > 0 && !creditsConflict && (mode === 'append' || (confirmed && errors === 0));
  const update = (changes: Partial<SheetSetup>) => {
    setSettings((current) => current.map((item, index) => index === active ? { ...item, ...changes } : item));
    setConfirmed(false);
  };
  const changeIncluded = (index: number, included: boolean) => {
    setSettings((current) => current.map((item, position) => position === index ? { ...item, included } : item));
    setConfirmed(false);
  };

  return (
    <dialog className="composer-panel grade-import-modal" ref={dialogRef} aria-labelledby="grade-import-title" onCancel={onClose}>
      <div className="composer-top">
        <h2 id="grade-import-title">Importar notas desde Excel/CSV</h2>
        <button type="button" className="icon-button" aria-label="Cerrar" onClick={onClose}><X size={18} /></button>
      </div>
      <label className="grade-import-file">
        Archivo de notas (.xlsx, .xls o .csv)
        <input type="file" accept=".xlsx,.xls,.csv" onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) void load(file);
        }} />
      </label>
      {busy && <p role="status">Leyendo {fileName}…</p>}
      {error && <p className="grade-import-error" role="alert">{error}</p>}

      {sheet && setup && result && (
        <form onSubmit={(event) => {
          event.preventDefault();
          if (!canImport) return;
          try { onImport(rows, mode); }
          catch { setError('No se pudieron guardar las notas en este navegador. Los datos actuales se conservaron.'); }
        }}>
          <fieldset>
            <legend>Hojas de {fileName}</legend>
            <div className="grade-import-sheet-list">
              {sheets.map((item, index) => (
                <div className="grade-import-sheet" key={item.name}>
                  <input aria-label={'Incluir hoja ' + item.name} type="checkbox" checked={settings[index].included}
                    onChange={(event) => changeIncluded(index, event.target.checked)} />
                  <button type="button" aria-pressed={active === index} onClick={() => setActive(index)}>{item.name}</button>
                  <small>{parsed[index].entries.length} registros</small>
                </div>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend>Columnas de {sheet.name}</legend>
            {hasOriginalLayout(kind, sheet.rows) && <label className="grade-import-option">
              <input type="checkbox" checked={setup.useOriginal} onChange={(event) => update({ useOriginal: event.target.checked })} />
              Leer el formato original de la hoja
            </label>}
            {!setup.useOriginal && (
              <>
                <label className="grade-import-header-row">Fila de encabezados (0 si no tiene)
                  <input type="number" min="0" max={Math.max(1, sheet.rows.length)} value={setup.header + 1} onChange={(event) => {
                    if (event.target.value === '') return;
                    const header = Number(event.target.value) - 1;
                    if (header >= -1 && header < sheet.rows.length) update(changeHeader(kind, sheet, setup, header));
                  }} />
                </label>
                <div className="grade-import-mapping">
                  {fieldsFor(kind).map(({ key, label }) => (
                    <label key={key}>{label}
                      <select value={setup.mapping[key] ?? ''} onChange={(event) => update({
                        mapping: { ...setup.mapping, [key]: event.target.value === '' ? undefined : Number(event.target.value) },
                      })}>
                        <option value="">Sin columna</option>
                        {Array.from({ length: Math.max(0, ...sheet.rows.slice(Math.max(setup.header, 0), setup.header + 15).map((row) => row.length)) }, (_, index) => (
                          <option key={index} value={index}>{columnName(index)} · {cellText(sheet.rows[setup.header]?.[index]) || 'Sin encabezado'}</option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>
              </>
            )}
            {kind === 'school' && !setup.useOriginal && <div className="grade-import-mapping">
              <label>Nivel si falta en la fila
                <select value={setup.level} onChange={(event) => update({ level: event.target.value as Level })}>
                  {levels.map((level) => <option key={level}>{level}</option>)}
                </select>
              </label>
              <label>Semestre si falta en la fila
                <select value={setup.schoolPeriod} onChange={(event) => update({ schoolPeriod: event.target.value as Period })}>
                  {Object.entries(periodLabels).map(([period, label]) => <option value={period} key={period}>{label}</option>)}
                </select>
              </label>
            </div>}
            {kind === 'university' && <UniversityPeriodInput key={sheet.name} value={setup.universityPeriod} admissionYear={setup.admissionYear}
              onChange={(value) => update({ universityPeriod: value })} />}
          </fieldset>

          <div className="grade-import-preview">
            <h3>Vista previa de {sheet.name}</h3>
            <p>{result.entries.length ? 'Mostrando ' + Math.min(12, result.entries.length) + ' de ' + result.entries.length + ' registros válidos.' : 'No hay registros válidos para previsualizar.'}</p>
            {result.entries.length > 0 && (
              <div className="grade-import-table-wrap">
                <table>
                  <thead><tr><th scope="col">Fila</th><th scope="col">Asignatura o ramo</th><th scope="col">Período</th><th scope="col">Evaluación</th>
                    {kind === 'university' && <><th scope="col">Créditos</th><th scope="col">Peso</th></>}<th scope="col">Nota</th></tr></thead>
                  <tbody>{result.entries.slice(0, 12).map((row, index) => (
                    <tr key={index}>
                      <td>{row.row}</td>
                      <td>{row.subject || 'Promedio del nivel'}{row.kind === 'university' && row.code && <small>{row.code}</small>}</td>
                      <td>{row.kind === 'school' ? row.level + ' · ' + periodLabels[row.period] : row.period}</td>
                      <td>{row.evaluation || (row.kind === 'university' && row.recorded ? 'Nota final' : '—')}{row.kind === 'school' && row.removed && <small>Eliminada</small>}</td>
                      {row.kind === 'university' && <><td>{row.credits ?? '—'}</td><td>{row.weight === null ? '—' : row.weight.toLocaleString('es-CL') + ' %'}</td></>}
                      <td>{formatGrade(row.grade)}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            )}
            {result.errors.length > 0 && <div className="grade-import-error">
              <strong>{result.errors.length} filas por revisar en esta hoja</strong>
              <ul>{result.errors.slice(0, 8).map(({ row, message }, index) => <li key={index}>Fila {row} · {message}</li>)}</ul>
            </div>}
          </div>

          <fieldset className="grade-import-mode">
            <legend>Guardar en este navegador</legend>
            <label className="grade-import-option"><input type="radio" name="grade-import-mode" checked={mode === 'append'} onChange={() => setMode('append')} />Agregar a lo existente</label>
            <label className="grade-import-option"><input type="radio" name="grade-import-mode" checked={mode === 'replace'} onChange={() => { setMode('replace'); setConfirmed(false); }} />Reemplazar lo existente</label>
            {mode === 'replace' && (
              <label className="grade-import-option grade-import-confirm">
                <input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />
                {kind === 'school' ? 'Confirmo reemplazar las notas de los cuatro niveles por este archivo.'
                  : 'Confirmo reemplazar las notas universitarias y las de la malla. Se conservarán las filas de la malla.'}
              </label>
            )}
          </fieldset>
          {errors > 0 && <p className="grade-import-error">{mode === 'replace' ? 'Corrige o excluye las hojas con errores antes de reemplazar.' : 'Se omitirán ' + errors + ' filas con errores.'}</p>}
          {creditsConflict && <p className="grade-import-error">Las hojas seleccionadas indican distintos créditos para {creditsConflict}.</p>}
          <div className="grade-import-footer">
            <span aria-live="polite">{rows.length} registros en {selected.length} hojas seleccionadas</span>
            <button type="button" className="ghost-button" onClick={onClose}>Cancelar</button>
            <button type="submit" className="primary-button" disabled={!canImport}>Confirmar importación</button>
          </div>
        </form>
      )}
    </dialog>
  );
}

function columnName(index: number): string {
  const current = String.fromCharCode(65 + index % 26);
  return index < 26 ? current : columnName(Math.floor(index / 26) - 1) + current;
}

function UniversityPeriodInput({ value, admissionYear, onChange }: { value: string; admissionYear?: number; onChange: (value: string) => void }) {
  const [text, setText] = useState(value);
  const invalid = !universityPeriod(text, admissionYear);
  return (
    <label className="grade-import-header-row">Semestre si falta en la fila
      <input value={text} aria-invalid={invalid} onChange={(event) => {
        setText(event.target.value);
        const period = universityPeriod(event.target.value, admissionYear);
        onChange(period ?? '');
      }} placeholder="2027-1" />
      {invalid && <small>Usa AAAA-1, AAAA-2 o 1 Sem.</small>}
    </label>
  );
}
