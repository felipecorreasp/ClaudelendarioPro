import { Fragment, useState } from 'react';
import { ChevronDown, Plus, Trash2 } from 'lucide-react';
import { GradeSheetCell } from '@/components/GradeSheetCell';
import { formatGrade } from '@/lib/schoolGrades';
import { assessmentDetailGrade, assessmentGrade, detailGroupGrade, normalizeUniversityGrade, validAssessmentWeight } from '@/lib/universityGrades';
import type { UniversityAssessment, UniversityAssessmentDetail, UniversityDetailGroup, UniversitySubgrade } from '@/types';

const gradeError = 'Usa una nota de 1,00 a 7,00 o en formato 65.';
const percentError = 'Usa un porcentaje entre 0 y 100.';

const decimal = (value: string) => {
  const text = value.trim().replace(',', '.');
  return /^\d+(?:\.\d+)?$/.test(text) && Number.isFinite(Number(text)) ? Number(text) : null;
};
const percentValue = (value: string) => {
  const number = decimal(value.trim().replace(/%$/, ''));
  return number !== null && number <= 100 ? number : null;
};
const percent = (value: number) => value.toLocaleString('es-CL', { maximumFractionDigits: 12 });
const assessmentFields = ['name', 'weight', 'grade'] as const;

function nextName(entries: { name: string }[], prefix: string) {
  let index = entries.length + 1;
  while (entries.some(({ name }) => name === prefix + index)) index++;
  return prefix + index;
}

function assessmentChange(key: (typeof assessmentFields)[number], value: string): Partial<UniversityAssessment> | string {
  if (key === 'name') return value.trim() ? { name: value.trim() } : 'Ingresa un nombre.';
  if (key === 'weight') {
    const number = percentValue(value);
    return number === null ? percentError : { weight: number };
  }
  const grade = normalizeUniversityGrade(value);
  return grade === null && value.trim() ? gradeError : { grade };
}

export function UniversityAssessmentSheet({ assessments, onChange }: {
  assessments: UniversityAssessment[];
  onChange: (items: UniversityAssessment[]) => void;
}) {
  const [open, setOpen] = useState<number | null>(null);
  const update = (index: number, change: Partial<UniversityAssessment>) =>
    onChange(assessments.map((assessment, position) => position === index ? { ...assessment, ...change } : assessment));

  const save = (index: number, key: (typeof assessmentFields)[number], value: string) => {
    const change = assessmentChange(key, value);
    if (typeof change === 'string') return change;
    update(index, change);
  };

  const paste = (row: number, column: number, cells: string[][]) => {
    const next = [...assessments];
    for (const [offset, values] of cells.entries()) {
      if (column + values.length > assessmentFields.length) return 'Pega datos dentro de Evaluación, Peso y Nota.';
      const index = row + offset;
      let item = next[index] ?? { name: nextName(next, 'Evaluación '), weight: 0, grade: null };
      for (const [position, value] of values.entries()) {
        const key = assessmentFields[column + position];
        if ((key === 'grade' && (item.averagedFrom || item.detail?.useResult)) ||
            (key === 'name' && assessments.some(({ averagedFrom }) => averagedFrom?.includes(item.name)))) {
          return 'La selección incluye una celda calculada.';
        }
        const change = assessmentChange(key, value);
        if (typeof change === 'string') return change;
        item = { ...item, ...change };
      }
      next[index] = item;
    }
    onChange(next);
    return undefined;
  };

  return (
    <>
      <div className="grade-sheet-scroll" role="region" aria-label="Tabla de evaluaciones" tabIndex={0}>
        <table className="grade-sheet uni-grade-sheet" aria-label="Evaluaciones del ramo">
          <thead><tr><th scope="col">Evaluación</th><th scope="col">Peso %</th><th scope="col">Nota</th><th scope="col">Detalle</th></tr></thead>
          <tbody>
            {!assessments.length && <tr><td colSpan={4}>Sin evaluaciones</td></tr>}
            {assessments.map((assessment, index) => {
              const computed = Boolean(assessment.averagedFrom || assessment.detail?.useResult);
              const usedByFormula = assessments.some(({ averagedFrom }) => averagedFrom?.includes(assessment.name));
              const final = assessmentGrade(assessment, assessments);
              const grade = final ?? assessmentGrade(assessment, assessments, true);
              const detailCount = assessment.detail?.groups.reduce((sum, group) => sum + group.entries.length, 0);
              return <Fragment key={index}>
                <tr>
                  <td><GradeSheetCell row={index} column={0} inputMode="text" label={'Evaluación ' + (index + 1)}
                    value={assessment.name} readOnly={usedByFormula} onSave={(value) => save(index, 'name', value)}
                    onPaste={(cells) => paste(index, 0, cells)} /></td>
                  <td><GradeSheetCell row={index} column={1} value={percent(assessment.weight)}
                    label={'Ponderación de ' + assessment.name} onSave={(value) => save(index, 'weight', value)}
                    onPaste={(cells) => paste(index, 1, cells)} /></td>
                  <td className={computed ? 'grade-sheet-result' : undefined}><GradeSheetCell row={index} column={2}
                    value={grade === null ? '' : formatGrade(grade)} label={'Nota de ' + assessment.name}
                    readOnly={computed} onSave={(value) => save(index, 'grade', value)}
                    onPaste={(cells) => paste(index, 2, cells)} />
                    {grade !== null && final === null && <small className="grade-sheet-help">Provisional</small>}</td>
                  <td><div className="grade-sheet-row-actions uni-grid-actions">
                    <button type="button" className="ghost-button" aria-label={'Detalle de ' + assessment.name} aria-expanded={open === index}
                      onClick={() => setOpen(open === index ? null : index)}>
                      <ChevronDown size={13} /> Detalle{detailCount ? ' (' + detailCount + ')' : ''}
                    </button>
                    <button type="button" className="icon-button danger-button" aria-label={'Eliminar evaluación ' + assessment.name}
                      title="Eliminar evaluación" onClick={() => {
                        setOpen(null);
                        onChange(assessments.filter((_, position) => position !== index));
                      }}><Trash2 size={14} /></button>
                  </div></td>
                </tr>
                {open === index && <tr className="grade-detail-row"><td colSpan={4}>
                  {assessment.averagedFrom
                    ? <p className="grade-sheet-help">{assessment.name} se calcula con {assessment.averagedFrom.join(', ')}. Puedes editar esas notas en la tabla.</p>
                    : <AssessmentDetail assessment={assessment} onChange={(detail) => update(index, { detail })} />}
                </td></tr>}
              </Fragment>;
            })}
          </tbody>
        </table>
      </div>
      <div className="grade-sheet-toolbar">
        <button className="ghost-button" type="button" onClick={() => onChange([
          ...assessments, { name: nextName(assessments, 'Evaluación '), weight: 0, grade: null },
        ])}><Plus size={14} /> Evaluación</button>
      </div>
    </>
  );
}

const blankGroup = (name: string, weight: number): UniversityDetailGroup => ({ name, weight, method: 'mean', entries: [] });

function AssessmentDetail({ assessment, onChange }: {
  assessment: UniversityAssessment;
  onChange: (detail: UniversityAssessmentDetail) => void;
}) {
  const detail = assessment.detail ?? { groups: [blankGroup(assessment.name, 100)], useResult: false };
  const final = assessmentDetailGrade(detail);
  const result = final ?? assessmentDetailGrade(detail, true);
  const total = detail.groups.reduce((sum, group) => sum + group.weight, 0);
  const updateGroup = (index: number, updates: Partial<UniversityDetailGroup>) => onChange({
    ...detail, groups: detail.groups.map((group, position) => position === index ? { ...group, ...updates } : group),
  });
  const removeGroup = (index: number) => {
    const groups = detail.groups.filter((_, position) => position !== index);
    if (groups.length === 1) groups[0] = { ...groups[0], weight: 100 };
    onChange({ ...detail, groups });
  };

  return (
    <div className="assessment-detail" aria-label={'Evaluaciones de detalle de ' + assessment.name}>
      <div className="grade-sheet-toolbar">
        <strong>Notas que componen {assessment.name}</strong>
        <label><input type="checkbox" checked={detail.useResult} onChange={(event) => onChange({ ...detail, useResult: event.target.checked })} /> Usar el resultado como nota</label>
        <span className="grade-sheet-result">{result !== null && final === null ? 'Tendencia' : 'Resultado'} {formatGrade(result)}</span>
      </div>
      {detail.roundToTenth && <p className="grade-sheet-help">Este resultado se redondea a un decimal.</p>}
      {!validAssessmentWeight(total) && <p className="weight-warning" role="status">Los pesos de los grupos deben sumar 100 %.</p>}
      {detail.useResult && result === null && <p className="grade-sheet-help" role="status">Completa las notas o revisa los pesos del detalle.</p>}
      {detail.groups.map((group, index) => {
        const updateEntry = (entryIndex: number, update: Partial<UniversitySubgrade>) => updateGroup(index, {
          entries: group.entries.map((entry, position) => position === entryIndex ? { ...entry, ...update } : entry),
        });
        const points = group.method === 'points';
        const weighted = group.method === 'weighted';
        return <section key={index} className="assessment-detail-group">
          <div className="grade-detail-controls">
            {detail.groups.length > 1 && <>
              <label>Grupo<input value={group.name} onChange={(event) => updateGroup(index, { name: event.target.value })} /></label>
              <label>Peso del grupo %<input type="number" min="0" max="100" step="any" value={group.weight} onChange={(event) => {
                const number = event.target.valueAsNumber;
                if (number >= 0 && number <= 100) updateGroup(index, { weight: number });
                else if (event.target.value === '') updateGroup(index, { weight: 0 });
              }} /></label>
            </>}
            <label>Cálculo
              <select value={group.method} onChange={(event) => updateGroup(index, { method: event.target.value as UniversityDetailGroup['method'] })}>
                <option value="mean">Promedio simple</option><option value="weighted">Promedio ponderado</option><option value="points">Puntos acumulados</option>
              </select>
            </label>
            {points && <label>Puntos para un 7,00<input type="number" min="0.01" step="any" value={group.target ?? ''}
              onChange={(event) => updateGroup(index, { target: event.target.valueAsNumber > 0 ? event.target.valueAsNumber : undefined })} /></label>}
            <strong>Nota del grupo {formatGrade(detailGroupGrade(group, true))}</strong>
            {detail.groups.length > 1 && <button className="school-text-button" type="button" onClick={() => removeGroup(index)}>Quitar grupo</button>}
          </div>
          <div className="grade-sheet-scroll" role="region" aria-label="Tabla de controles e informes" tabIndex={0}>
            <table className="grade-sheet grade-detail-table" aria-label={'Detalle de ' + group.name}>
              <thead><tr><th scope="col">Control, informe u otra actividad</th>
                {weighted && <th scope="col">Peso %</th>}<th scope="col">{points ? 'Puntos' : 'Nota'}</th><th scope="col">Acción</th></tr></thead>
              <tbody>
                {!group.entries.length && <tr><td colSpan={weighted ? 4 : 3}>Sin notas de detalle</td></tr>}
                {group.entries.map((entry, position) => (
                  <tr key={position}>
                    <td><GradeSheetCell row={position} column={0} inputMode="text" label={'Nombre del detalle ' + (position + 1)}
                      value={entry.name} onSave={(text) => {
                        if (!text.trim()) return 'Ingresa un nombre.';
                        updateEntry(position, { name: text.trim() });
                      }} /></td>
                    {weighted && <td><GradeSheetCell row={position} column={1} label={'Peso de ' + entry.name}
                      value={entry.weight === undefined ? '' : percent(entry.weight)} onSave={(text) => {
                        const value = percentValue(text);
                        if (value === null && text.trim()) return percentError;
                        updateEntry(position, { weight: value ?? undefined });
                      }} /></td>}
                    <td><GradeSheetCell row={position} column={2} label={(points ? 'Puntos de ' : 'Nota de detalle de ') + entry.name}
                      value={entry.value === null ? '' : points ? String(entry.value) : formatGrade(entry.value)}
                      onSave={(text) => {
                        const value = points ? decimal(text) : normalizeUniversityGrade(text);
                        if (value === null && text.trim()) return points ? 'Usa un número de puntos desde 0.' : gradeError;
                        updateEntry(position, { value });
                      }} onPaste={(cells) => {
                        if (cells.some((line) => line.length !== 1)) return 'Pega una columna de notas o puntos.';
                        const entries = [...group.entries];
                        for (const [offset, [text]] of cells.entries()) {
                          const value = points ? decimal(text) : normalizeUniversityGrade(text);
                          if (value === null && text.trim()) return points ? 'Usa un número de puntos desde 0.' : gradeError;
                          const index = position + offset;
                          const item = entries[index] ?? { name: nextName(entries, 'Actividad '), value: null };
                          entries[index] = { ...item, value };
                        }
                        updateGroup(index, { entries });
                      }} /></td>
                    <td><button type="button" className="icon-button danger-button" aria-label={'Eliminar detalle ' + entry.name}
                      onClick={() => updateGroup(index, { entries: group.entries.filter((_, i) => i !== position) })}><Trash2 size={14} /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {weighted && group.entries.length > 0 && !validAssessmentWeight(group.entries.reduce((sum, entry) => sum + (entry.weight ?? 0), 0)) && (
            <p className="weight-warning" role="status">Los pesos de estas actividades deben sumar 100 %.</p>
          )}
          <button className="school-text-button" type="button" onClick={() => updateGroup(index, {
            entries: [...group.entries, { name: nextName(group.entries, 'Actividad '), value: null }],
          })}>Agregar nota de detalle</button>
        </section>;
      })}
      <button className="ghost-button" type="button" onClick={() => onChange({
        ...detail, groups: [...detail.groups, blankGroup('Grupo ' + (detail.groups.length + 1), 0)],
      })}><Plus size={14} /> Grupo de detalle</button>
    </div>
  );
}
