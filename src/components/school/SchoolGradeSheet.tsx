import { Fragment, useEffect, useRef, useState } from 'react';
import { GradeSheetCell } from '@/components/GradeSheetCell';
import { SchoolGradeSheet as AnnualGradeSheet } from '@/components/SchoolGradeSheet';
import { editInformativeNotes, formatGrade, formatSemesterGrade, informativeLabel, informativeNotes, mean, periodAverage, schoolAreaKey, semesterGrade } from '@/lib/schoolGrades';
import type { Period, SchoolYear, Subject } from '@/lib/schoolGrades';
import { normalizeUniversityGrade } from '@/lib/universityGrades';
import {
  addInformative, addInformativeColumn, formatInformative, informativeAreaAverage, informativeAverage, informativeStudentAverage,
  informativeWidths, removeInformative, removeInformativeColumn,
} from './informativeGrades';

type SubjectRow = { subject: Subject; index: number };
type Section = { area?: string; rows: SubjectRow[] };

function schoolSections(subjects: Subject[]): Section[] {
  const sections: Section[] = [];
  const areas = new Map<string, Section>();
  subjects.forEach((subject, index) => {
    const row = { subject, index };
    if (!subject.area) {
      sections.push({ rows: [row] });
      return;
    }
    const key = schoolAreaKey(subject.area);
    const existing = areas.get(key);
    if (existing) existing.rows.push(row);
    else {
      const section = { area: subject.area, rows: [row] };
      areas.set(key, section);
      sections.push(section);
    }
  });
  return sections;
}

export function SchoolGradeSheet({ year, period, onChange, onSettings }: {
  year: SchoolYear;
  period: Period;
  onChange: (update: (year: SchoolYear) => SchoolYear) => void;
  onSettings: (index: number) => void;
}) {
  const [organizing, setOrganizing] = useState<number | null>(null);
  const [showUnassigned, setShowUnassigned] = useState(() =>
    period !== 'annual' && year.subjects.some((subject) => informativeNotes(subject, period, 0).length > 0)
  );
  const organizerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (organizing !== null) organizerRef.current?.scrollIntoView({ block: 'nearest' });
  }, [organizing]);
  const sections = schoolSections(year.subjects);
  if (period === 'annual') {
    return <AnnualGradeSheet year={year} period={period} onChange={onChange} onSettings={onSettings} />;
  }

  const semester = period;
  const widths = informativeWidths(year, semester);
  const count = widths.length;
  const visualRows = sections.flatMap(({ rows }) => rows);
  const visualPositions = new Map(visualRows.map(({ index }, position) => [index, position]));
  const groups = Array.from({ length: count + 1 }, (_, group) => {
    const width = group === 0
      ? Math.max(0, ...year.subjects.map((subject) => informativeNotes(subject, semester, 0).length)) + 1
      : widths[group - 1];
    const shade = group === 0 ? undefined : group % 2 === 0 ? 'even' : 'odd';
    return { group, width, shade };
  }).filter(({ group }) => showUnassigned || count === 0 || group !== 0);
  let column = 0;
  const columns = groups.map((group) => {
    const start = column;
    column += group.width + 1;
    return { ...group, start };
  });
  const totalColumns = column + 2;
  const selected = organizing === null ? null : year.subjects[organizing];

  const deleteInformative = (group: number) => {
    if (!window.confirm('¿Eliminar la ' + informativeLabel(group) + '? Sus notas pasarán a «Sin informativa».')) return;
    if (count === 1 || year.subjects.some((subject) => informativeNotes(subject, semester, group).length)) setShowUnassigned(true);
    onChange((current) => removeInformative(current, semester, group));
  };

  const deleteColumn = (group: number, column: number) => {
    if (year.subjects.some((subject) => informativeNotes(subject, semester, group)[column])) setShowUnassigned(true);
    onChange((current) => removeInformativeColumn(current, semester, group, column));
  };

  const write = (row: number, group: number, offset: number, cells: string[][]) => {
    if (row + cells.length > visualRows.length) return 'La selección supera las filas de asignaturas.';
    const values = cells.map((line) => line.map((cell) => cell.trim() ? normalizeUniversityGrade(cell) : null));
    if (values.some((line, i) => line.some((grade, j) => grade === null && cells[i][j].trim()))) {
      return 'Usa notas de 1,00 a 7,00.';
    }
    const bySubject = new Map(values.map((line, index) => [visualRows[row + index].index, line]));
    onChange((current) => ({
      ...current,
      subjects: current.subjects.map((subject, index) => {
        const grades = bySubject.get(index);
        return grades ? editInformativeNotes(subject, semester, group, offset, grades) : subject;
      }),
    }));
    return undefined;
  };

  const resultCells = (members: Subject[]) => columns.map(({ group, width, shade }) => (
    <Fragment key={group}>
      <td className="grade-area-space" colSpan={width} data-informative-shade={shade} />
      <td className="grade-sheet-result school-informative-end">{group === 0
        ? formatGrade(mean(members.flatMap((subject) => informativeNotes(subject, semester, 0).map(({ grade }) => grade))))
        : formatInformative(informativeAreaAverage(members, semester, group))}</td>
    </Fragment>
  ));
  const unassignedAverage = periodAverage(year.subjects.map((subject) => ({
    ...subject, [semester]: informativeNotes(subject, semester, 0).map(({ grade }) => grade),
  })), semester);

  return (
    <>
      <div className="grade-sheet-toolbar">
        <span>{count} informativas</span>
        <label><input type="checkbox" checked={showUnassigned || count === 0} disabled={count === 0}
          onChange={(event) => setShowUnassigned(event.target.checked)} /> Mostrar sin informativa</label>
        <button className="ghost-button" type="button" onClick={() => onChange((current) => addInformative(current, semester))}>+ Informativa</button>
      </div>
      <p className="grade-sheet-help">Las informativas se redondean a un decimal. Al quitar una columna o una informativa, sus notas pasan a «Sin informativa» y siguen contando en el semestre.</p>
      <div className="grade-sheet-scroll school-sheet-scroll" role="region" aria-label="Tabla de notas por informativa" tabIndex={0}>
        <table className="grade-sheet school-grade-sheet" aria-label="Notas del semestre">
          <thead><tr>
            <th scope="col">Área o asignatura</th>
            {columns.map(({ group, width, shade }) => <Fragment key={group}>
              <th scope="colgroup" colSpan={width} data-informative-shade={shade}>
                <div className="school-informative-heading">
                  <span>{informativeLabel(group)}</span>
                  {group > 0 && <>
                    <button type="button" className="school-text-button school-informative-control"
                      aria-label={'Agregar columna a ' + informativeLabel(group)} title="Agregar columna"
                      onClick={() => onChange((current) => addInformativeColumn(current, semester, group))}>+</button>
                    <button type="button" className="school-text-button school-informative-control school-informative-delete"
                      aria-label={'Eliminar ' + informativeLabel(group)} title="Eliminar informativa"
                      onClick={() => deleteInformative(group)}>×</button>
                  </>}
                </div>
                {group > 0 && <div className="school-informative-columns">
                  {Array.from({ length: width }, (_, index) => (
                    <button key={index} type="button" className="school-text-button school-informative-control danger-button"
                      aria-label={'Quitar columna ' + (index + 1) + ' de ' + informativeLabel(group)}
                      title={'Quitar columna ' + (index + 1)} disabled={width === 1}
                      onClick={() => deleteColumn(group, index)}>×</button>
                  ))}
                </div>}
              </th>
              <th scope="col" className="grade-sheet-result school-informative-end">Prom.</th>
            </Fragment>)}
            <th scope="col" className="grade-sheet-result">Sem.</th>
          </tr></thead>
          {sections.map(({ area, rows }) => {
            const members = rows.map(({ subject }) => subject);
            return <tbody key={rows[0].index}>
              {area && <tr className="grade-area-row">
                <th scope="row">{area}</th>
                {resultCells(members)}
                <td className="grade-sheet-result">{formatSemesterGrade(semesterGrade(members.flatMap((subject) => subject[semester])))}</td>
              </tr>}
              {rows.map(({ subject, index }) => {
                const row = visualPositions.get(index) ?? 0;
                const calculated = semesterGrade(subject[semester]);
                const recorded = subject.reportCard?.[semester];
                return <tr key={index}>
                  <th scope="row" className={area ? 'grade-area-child' : undefined}>
                    <strong>{subject.name}</strong>
                    <div className="grade-sheet-row-actions">
                      <button className="school-text-button" type="button" onClick={() => { setOrganizing(null); onSettings(index); }}>
                        {area ? 'Cambiar área' : 'Peso o área'}
                      </button>
                      {subject[semester].length > 0 && <button className="school-text-button" type="button" aria-expanded={organizing === index}
                        onClick={() => setOrganizing(organizing === index ? null : index)}>Organizar notas</button>}
                    </div>
                  </th>
                  {columns.map(({ group, width, start, shade }) => {
                    const notes = informativeNotes(subject, semester, group);
                    return <Fragment key={group}>
                      {Array.from({ length: width }, (_, offset) => {
                        const note = notes[offset];
                        return <td key={offset} className="grade-sheet-cell" data-informative-shade={shade}>
                          <GradeSheetCell row={row} column={start + offset}
                            value={note ? formatGrade(note.grade) : ''} title={note?.name}
                            label={subject.name + ', ' + informativeLabel(group) + ', nota ' + (offset + 1)}
                            onSave={(value) => write(row, group, offset, [[value]])}
                            onPaste={(cells) => write(row, group, offset, cells)} />
                        </td>;
                      })}
                      <td className="grade-sheet-result school-informative-end">{group === 0
                        ? formatGrade(mean(notes.map(({ grade }) => grade)))
                        : formatInformative(informativeAverage(notes.map(({ grade }) => grade)))}</td>
                    </Fragment>;
                  })}
                  <td className="grade-sheet-result">
                    {formatSemesterGrade(calculated)}
                    {recorded !== undefined && recorded !== calculated && <small className="school-sheet-recorded">Registrado {formatGrade(recorded)}</small>}
                  </td>
                </tr>;
              })}
            </tbody>;
          })}
          {!sections.length && <tbody><tr><td colSpan={totalColumns}>Todavía no hay asignaturas en este nivel.</td></tr></tbody>}
          <tfoot><tr>
            <th scope="row">Promedio del alumno</th>
            {columns.map(({ group, width, shade }) => <Fragment key={group}>
              <td colSpan={width} data-informative-shade={shade} />
              <td className="grade-sheet-result school-informative-end">{group === 0
                ? formatGrade(unassignedAverage)
                : formatInformative(informativeStudentAverage(year.subjects, semester, group))}</td>
            </Fragment>)}
            <td className="grade-sheet-result">{formatGrade(periodAverage(year.subjects, semester))}</td>
          </tr></tfoot>
        </table>
      </div>
      {selected && <div className="grade-organize" ref={organizerRef} aria-label={'Organizar notas de ' + selected.name}>
        <div className="grade-sheet-toolbar"><strong>Organizar notas de {selected.name}</strong><button type="button" className="ghost-button" onClick={() => setOrganizing(null)}>Cerrar</button></div>
        <div className="grade-organize-list">{selected[semester].map((grade, index) => (
          <label key={index}>
            {selected.evaluationNames?.[semester]?.[index] || 'Nota ' + (index + 1)} · {formatGrade(grade)}
            <select value={selected.informativeGroups?.[semester]?.[index] ?? 0}
              onChange={(event) => {
                const target = Number(event.target.value);
                if (target === 0) setShowUnassigned(true);
                onChange((current) => ({
                  ...current, subjects: current.subjects.map((subject, position) => position === organizing ? {
                    ...subject,
                    informativeGroups: {
                      ...subject.informativeGroups,
                      [semester]: subject[semester].map((_, noteIndex) => noteIndex === index
                        ? target : subject.informativeGroups?.[semester]?.[noteIndex] ?? 0),
                    },
                  } : subject),
                }));
              }}>
              {Array.from({ length: count + 1 }, (_, group) => <option key={group} value={group}>{informativeLabel(group)}</option>)}
            </select>
          </label>
        ))}</div>
      </div>}
    </>
  );
}
