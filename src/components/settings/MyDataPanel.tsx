import { useState } from 'react';
import { ChevronRight, Download } from 'lucide-react';
import { ScheduleDownload } from '@/components/schedule/ScheduleDownload';
import type { CurriculumDataAction } from '@/components/curriculum/curriculumDataRequest';
import { restoreSemesterFavorites } from '@/components/schedule/semesterPlans';
import type { SavedSchedule } from '@/components/schedule/semesterPlans';
import { localBuscaCursosTerm } from '@/lib/buscacursos';
import { downloadGradeTemplate } from '@/lib/gradeWorkbook';
import { getLocalAppState, readStoredValue } from '@/lib/storage';
import type { Page } from '@/types';
import { BackupActions } from './BackupActions';
import type { BackupActionsProps } from './BackupActions';

export type DataDestination = Extract<Page, 'curriculum' | 'schedule' | 'school-grades' | 'university-grades'>;

function readSavedSchedules() {
  const favorites = readStoredValue<SavedSchedule[]>('claudelendario-schedule-favorites', []);
  const semesters = new Set([localBuscaCursosTerm]);
  for (const key of Object.keys(getLocalAppState())) {
    const semester = /^claudelendario-schedule-favorites:(\d{4}-[123])$/.exec(key)?.[1];
    if (semester) semesters.add(semester);
  }
  for (const favorite of favorites) {
    for (const { section } of favorite.selection) if (section.source?.semester) semesters.add(section.source.semester);
  }
  return [...semesters].sort().reverse().flatMap((semester) => restoreSemesterFavorites(semester).map((favorite) => ({
    ...favorite, semester, key: `${semester}:${favorite.id}`,
  })));
}

export function MyDataPanel({ id, backup, onNavigate }: {
  id: string;
  backup: BackupActionsProps;
  onNavigate: (destination: DataDestination, action?: CurriculumDataAction) => void;
}) {
  const [schedules] = useState(() => {
    try { return readSavedSchedules(); } catch { return []; }
  });
  const [scheduleKey, setScheduleKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const favorite = schedules.find(({ key }) => key === scheduleKey);

  async function template(kind: 'school' | 'university') {
    setError('');
    setBusy(true);
    try { await downloadGradeTemplate(kind); }
    catch { setError('No se pudo descargar la plantilla de Excel.'); }
    finally { setBusy(false); }
  }

  return <section id={id} className="settings-card my-data-panel" aria-label="Mis datos">
    <h2>Mis datos</h2>
    <section aria-label="Respaldo completo">
      <h3>Respaldo completo</h3>
      <BackupActions {...backup} />
    </section>
    <section aria-label="Malla curricular">
      <h3>Malla curricular</h3>
      <div className="backup-actions">
        <button className="ghost-button" type="button" onClick={() => onNavigate('curriculum', 'import')}>Importar malla</button>
        <button className="ghost-button" type="button" onClick={() => onNavigate('curriculum', 'export')}>Exportar malla</button>
      </div>
    </section>
    <section aria-label="Horarios">
      <h3>Horarios</h3>
      {schedules.length > 0 && <div className="backup-actions">
        <label>Horario guardado
          <select value={scheduleKey} onChange={(event) => setScheduleKey(event.target.value)}>
            <option value="">Selecciona un horario</option>
            {schedules.map(({ key, name, semester }) => <option key={key} value={key}>{name} · {semester}</option>)}
          </select>
        </label>
        {favorite && <ScheduleDownload key={favorite.key} semester={favorite.semester} selection={favorite.selection} />}
      </div>}
      <button className="ghost-button" type="button" onClick={() => onNavigate('schedule')}>
        {schedules.length ? 'Ir a Horarios' : 'Ir a Horarios para descargar .ics'} <ChevronRight size={14} aria-hidden="true" />
      </button>
    </section>
    <section aria-label="Notas y plantillas">
      <h3>Notas y plantillas</h3>
      <div className="backup-actions">
        <button className="ghost-button" type="button" disabled={busy} onClick={() => void template('school')}>
          <Download size={15} aria-hidden="true" /> Plantilla escolar (.xlsx)
        </button>
        <button className="ghost-button" type="button" disabled={busy} onClick={() => void template('university')}>
          <Download size={15} aria-hidden="true" /> Plantilla universitaria (.xlsx)
        </button>
        <button className="ghost-button" type="button" onClick={() => onNavigate('school-grades')}>Importar o exportar notas escolares</button>
        <button className="ghost-button" type="button" onClick={() => onNavigate('university-grades')}>Importar o exportar notas universitarias</button>
      </div>
      {error && <p className="auth-error" role="alert">{error}</p>}
    </section>
  </section>;
}
