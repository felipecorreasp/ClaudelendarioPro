import { Fragment, useEffect, useRef, useState } from 'react';
import { GradeSheetCell } from '@/components/GradeSheetCell';
import { editInformativeNotes, formatGrade, formatSemesterGrade, informativeLabel, informativeNotes, mean, periodAverage, schoolAreaKey, semesterGrade, semesters } from '@/lib/schoolGrades';
import type { Period, SchoolYear, Subject } from '@/lib/schoolGrades';
import { normalizeUniversityGrade } from '@/lib/universityGrades';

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

function AnnualGradeCell({ grade, recorded, annual = false }: {
  grade: number | null;
  recorded?: number;
  annual?: boolean;
}) {
  return <td className={annual ? 'grade-sheet-result' : undefined}>
    {annual ? formatGrade(grade) : formatSemesterGrade(grade)}
    {recorded !== undefined && (grade === null || formatGrade(grade) !== formatGrade(recorded)) && (
      <small className="school-sheet-recorded">Registrado {formatGrade(recorded)}</small>
    )}
  </td>;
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
    return <div className="grade-sheet-scroll school-sheet-scroll" role="region" aria-label="Tabla del resumen anual" tabIndex={0}><table className="grade-sheet school-grade-sheet">
      <thead><tr><th scope="col">Asignatura</th><th scope="col">Primer semestre</th><th scope="col">Segundo semestre</th><th scope="col">Anual</th></tr></thead>
      {sections.map(({ area, rows }) => {
        const grades = semesters.map((term) => semesterGrade(rows.flatMap(({ subject }) => subject[term])));
        return <tbody key={rows[0].index}>
          {area && <tr className="grade-area-row">
            <th scope="row">{area}</th>{grades.map((grade, index) => <td key={index}>{formatSemesterGrade(grade)}</td>)}
            <td>{formatGrade(mean(grades.filter((grade): grade is number => grade !== null)))}</td>
          </tr>}
          {rows.map(({ subject, index }) => {
            const first = semesterGrade(subject.firstSemester);
            const second = semesterGrade(subject.secondSemester);
            return <tr key={index}>
              <th scope="row" className={area ? 'grade-area-child' : undefined}>
                <strong>{subject.name}</strong>
                <div className="grade-sheet-row-actions"><button className="school-text-button" type="button" onClick={() => onSettings(index)}>
                  {area ? 'Cambiar área' : 'Peso o área'}
                </button></div>
              </th>
              <AnnualGradeCell grade={first} recorded={subject.reportCard?.firstSemester} />
              <AnnualGradeCell grade={second} recorded={subject.reportCard?.secondSemester} />
              <AnnualGradeCell grade={mean([first, second].filter((grade): grade is number => grade !== null))} recorded={subject.reportCard?.annual} annual />
            </tr>;
          })}
        </tbody>;
      })}
      <tfoot><tr><td colSpan={4}>El anual promedia los semestres redondeados a un decimal. Si falta un semestre, se muestra la tendencia del que tiene notas.</td></tr></tfoot>
      {!sections.length && <tbody><tr><td colSpan={4}>Todavía no hay asignaturas en este nivel.</td></tr></tbody>}
    </table></div>;
  }

  const semester = period;
  const count = year.informativeCounts?.[semester] ?? 3;
  const visualRows = sections.flatMap(({ rows }) => rows);
  const visualPositions = new Map(visualRows.map(({ index }, position) => [index, position]));
  const groups = Array.from({ length: count + 1 }, (_, group) => {
    const max = Math.max(0, ...year.subjects.map((subject) => informativeNotes(subject, semester, group).length));
    const width = group === 0 ? max + 1 : Math.max(year.informativeWidths?.[semester]?.[group - 1] ?? 4, max);
    const shade = group === 0 ? undefined : group % 2 === 0 ? 'even' : 'odd';
    return { group, width, shade };
  }).filter(({ group }) => showUnassigned || group !== 0);
  let column = 0;
  const columns = groups.map((group) => {
    const start = column;
    column += group.width + 1;
    return { ...group, start };
  });
  const totalColumns = column + 2;
  const selected = organizing === null ? null : year.subjects[organizing];

  const changeCount = (next: number) => onChange((current) => ({
    ...current,
    informativeCounts: { ...current.informativeCounts, [semester]: next },
    subjects: next < count ? current.subjects.map((subject) => ({
      ...subject,
      informativeGroups: subject.informativeGroups ? {
        ...subject.informativeGroups,
        [semester]: subject.informativeGroups[semester]?.map((group) => group > next ? 0 : group),
      } : undefined,
    })) : current.subjects,
  }));

  const addColumn = (group: number, width: number) => onChange((current) => ({
    ...current,
    informativeWidths: {
      ...current.informativeWidths,
      [semester]: Array.from({ length: count }, (_, index) => index === group - 1
        ? width + 1
        : current.informativeWidths?.[semester]?.[index] ?? 4),
    },
  }));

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
      <td className="grade-sheet-result school-informative-end">{formatGrade(mean(members.flatMap((subject) => informativeNotes(subject, semester, group).map(({ grade }) => grade))))}</td>
    </Fragment>
  ));
  const blockAverage = (group: number) => periodAverage(year.subjects.map((subject) => ({
    ...subject, [semester]: informativeNotes(subject, semester, group).map(({ grade }) => grade),
  })), semester);

  return (
    <>
      <div className="grade-sheet-toolbar">
        <span>{count} informativas</span>
        <label><input type="checkbox" checked={showUnassigned} onChange={(event) => setShowUnassigned(event.target.checked)} /> Mostrar sin informativa</label>
        <button className="ghost-button" type="button" onClick={() => changeCount(count + 1)}>Agregar informativa</button>
        {count > 1 && <button className="ghost-button" type="button" onClick={() => { changeCount(count - 1); setShowUnassigned(true); }} title="Sus notas pasan a Sin informativa">Quitar última</button>}
      </div>
      <p className="grade-sheet-help">Edita en la celda o pega un bloque desde Excel dentro de una informativa. Los promedios de cada bloque son de referencia.</p>
      <div className="grade-sheet-scroll school-sheet-scroll" role="region" aria-label="Tabla de notas" tabIndex={0}>
        <table className="grade-sheet school-grade-sheet" aria-label="Notas del semestre">
          <thead><tr>
            <th scope="col">Área o asignatura</th>
            {columns.map(({ group, width, shade }) => <Fragment key={group}>
              <th scope="colgroup" colSpan={width} data-informative-shade={shade}>
                {informativeLabel(group)}
                {group > 0 && <button type="button" className="school-text-button school-informative-add"
                  aria-label={'Agregar columna a ' + informativeLabel(group)} title="Agregar columna"
                  onClick={() => addColumn(group, width)}>+</button>}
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
                      <td className="grade-sheet-result school-informative-end">{formatGrade(mean(notes.map(({ grade }) => grade)))}</td>
                    </Fragment>;
                  })}
                  <td className="grade-sheet-result">{formatSemesterGrade(semesterGrade(subject[semester]))}</td>
                </tr>;
              })}
            </tbody>;
          })}
          {!sections.length && <tbody><tr><td colSpan={totalColumns}>Todavía no hay asignaturas en este nivel.</td></tr></tbody>}
          <tfoot><tr>
            <th scope="row">Promedio del alumno</th>
            {columns.map(({ group, width, shade }) => <Fragment key={group}>
              <td colSpan={width} data-informative-shade={shade} />
              <td className="grade-sheet-result school-informative-end">{formatGrade(blockAverage(group))}</td>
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
