import { useState } from 'react';
import { localDate } from '@/components/settings/academicTerms';
import { downloadTable } from '@/lib/exportFiles';
import type { ExportRows, TableFormat } from '@/lib/exportFiles';
import { ExportMenu } from './ExportMenu';

export function GradeExportMenu({ filename, periodSlug, currentLabel, rows, sheetName }: {
  filename: string;
  periodSlug: string;
  currentLabel: string;
  rows: (all: boolean) => ExportRows;
  sheetName: string;
}) {
  const [all, setAll] = useState(false);
  const download = (format: TableFormat) => {
    const data = rows(all);
    if (data.length < 2) throw new Error('No hay notas o asignaturas guardadas para esa selección.');
    return downloadTable(filename + '-' + (all ? 'todo-' + localDate() : periodSlug), sheetName, data, format);
  };
  return <ExportMenu label="Exportar notas" options={[
    { label: 'Excel (.xlsx)', download: () => download('xlsx') },
    { label: 'CSV', download: () => download('csv') },
  ]}>
    <label>Datos a exportar
      <select value={all ? 'all' : 'current'} onChange={(event) => setAll(event.target.value === 'all')}>
        <option value="current">{currentLabel}</option>
        <option value="all">Todo</option>
      </select>
    </label>
  </ExportMenu>;
}
