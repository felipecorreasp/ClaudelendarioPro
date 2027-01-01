import { useState } from 'react';
import { ExportMenu } from '@/components/export/ExportMenu';
import { readAcademicTerms, termError } from '@/components/settings/academicTerms';
import { readStoredValue } from '@/lib/storage';
import type { SelectedSection } from '@/lib/schedule';
import type { CalendarEvent } from '@/types';
import { downloadScheduleCsv, downloadScheduleIcs, downloadScheduleImage } from './scheduleExport';

export function ScheduleDownload({ semester, selection }: { semester: string; selection: SelectedSection[] }) {
  const [dates, setDates] = useState(() => {
    const term = readAcademicTerms(readStoredValue<CalendarEvent[]>('claudelendario-events', [])).find(({ code }) => code === semester);
    return term && !termError(term) ? { from: term.start, to: term.end } : { from: '', to: '' };
  });
  return <ExportMenu label="Descargar horario" options={[
    { label: 'Imagen PNG', download: () => downloadScheduleImage(semester, selection) },
    { label: 'Resumen CSV', download: () => downloadScheduleCsv(semester, selection) },
    { label: 'Calendario (.ics)', download: () => downloadScheduleIcs(semester, selection, dates.from, dates.to) },
  ]}>
    <fieldset>
      <legend>Fechas para el archivo .ics</legend>
      <label>Desde<input type="date" value={dates.from} onChange={(event) => setDates({ ...dates, from: event.target.value })} /></label>
      <label>Hasta<input type="date" min={dates.from} value={dates.to} onChange={(event) => setDates({ ...dates, to: event.target.value })} /></label>
    </fieldset>
  </ExportMenu>;
}
