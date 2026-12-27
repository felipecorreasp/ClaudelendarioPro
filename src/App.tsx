import { useEffect, useState } from 'react';
import { UserRound } from 'lucide-react';
import { CalendarView } from '@/components/CalendarView';
import { StudyPage } from '@/components/calendar/StudyPage';
import { useStudyProfileSync } from '@/components/calendar/useStudyProfileSync';
import { HelpButton } from '@/components/help/HelpButton';
import type { HelpSectionId } from '@/components/help/helpContent';
import { SchoolGrades } from '@/components/SchoolGrades';
import type { SchoolView } from '@/components/SchoolGrades';
import { SettingsModal } from '@/components/SettingsModal';
import { Sidebar } from '@/components/Sidebar';
import { SyncStatusBadge } from '@/components/SyncStatusBadge';
import { UniGrades } from '@/components/UniGrades';
import type { UniversityView } from '@/components/UniGrades';
import { useAuth } from '@/context/useAuth';
import type { SendSchedule } from '@/components/ScheduleBuilder';
import { initialEvents } from '@/data/mockData';
import { replaceScheduleEvents } from '@/lib/schedule';
import { readStoredValue, writeStoredValue } from '@/lib/storage';
import type { AcademicMode, CalendarEvent, Page, UserPreferences } from '@/types';
import './navigation.css';

const calendarKey = 'claudelendario-events';
const modeKey = 'claudelendario-academic-mode';
const defaultPreferences: UserPreferences = { theme: 'light', palette: 'clean', customAccent: '#e14a3b', celebration: true };
const schoolViews: Partial<Record<Page, SchoolView>> = { 'school-grades': 'grades', 'school-schedule': 'schedule', paes: 'paes' };
const universityViews: Partial<Record<Page, UniversityView>> = { 'university-grades': 'grades', curriculum: 'curriculum', schedule: 'schedule' };
const schoolPages: Record<SchoolView, Page> = { grades: 'school-grades', schedule: 'school-schedule', paes: 'paes' };

const headings: Record<Exclude<Page, 'calendar' | 'settings'>, { title: string; help: HelpSectionId }> = {
  'school-grades': { title: 'Notas Escolares', help: 'notas_escolares' },
  'school-schedule': { title: 'Horario escolar', help: 'horario_escolar' },
  paes: { title: 'Simulador PAES', help: 'paes' },
  'university-grades': { title: 'Notas Universitarias', help: 'notas_universitarias' },
  curriculum: { title: 'Malla Curricular', help: 'malla' },
  schedule: { title: 'Horarios', help: 'horarios' },
  progress: { title: 'Progreso', help: 'progreso' },
  friends: { title: 'Amigos', help: 'amigos' },
};

function Workspace() {
  useStudyProfileSync();
  const [page, setPage] = useState<Page>('calendar');
  const [academicMode, setAcademicMode] = useState<AcademicMode>(() =>
    readStoredValue<AcademicMode>(modeKey, 'school') === 'university' ? 'university' : 'school',
  );
  const [collapsed, setCollapsed] = useState(false);
  const [events, setEvents] = useState<CalendarEvent[]>(() => readStoredValue(calendarKey, initialEvents));
  const [calendarFocus, setCalendarFocus] = useState<Pick<CalendarEvent, 'date' | 'start'>>();
  const [preferences, setPreferences] = useState<UserPreferences>(() => readStoredValue('claudelendario-preferences', defaultPreferences));

  useEffect(() => { writeStoredValue(calendarKey, events); }, [events]);
  useEffect(() => { writeStoredValue('claudelendario-preferences', preferences); }, [preferences]);
  useEffect(() => { writeStoredValue(modeKey, academicMode); }, [academicMode]);

  const schoolView = schoolViews[page];
  const universityView = universityViews[page];

  const navigate = (next: Page) => {
    setCalendarFocus(undefined);
    setPage(next);
  };

  const changeMode = (mode: AcademicMode) => {
    if (mode === academicMode) return;
    setAcademicMode(mode);
    if (schoolView || universityView) navigate(mode === 'school' ? 'school-grades' : 'university-grades');
  };

  const sendSchedule: SendSchedule = (incoming, from, to) => {
    if (!incoming.length) return;
    const next = replaceScheduleEvents(events, incoming, from, to);
    writeStoredValue(calendarKey, next);
    setEvents(next);
    setCalendarFocus(incoming[0]);
    setPage('calendar');
  };

  const accent = preferences.palette === 'classic' ? '#b9744f' : preferences.palette === 'custom' ? preferences.customAccent : '#e14a3b';
  return (
    <div className="app-shell" data-theme={preferences.theme} data-palette={preferences.palette} style={{ '--accent': accent } as React.CSSProperties}>
      <Sidebar collapsed={collapsed} page={page} academicMode={academicMode}
        onToggle={() => setCollapsed(!collapsed)}
        onPageChange={navigate} />
      <main className="main-content app-main">
        <header className="app-topbar">
          <div className="app-topbar-controls">
            <div className="academic-switch" role="group" aria-label="Modo académico">
              <button type="button" aria-pressed={academicMode === 'school'} className={academicMode === 'school' ? 'switch-active' : ''}
                onClick={() => changeMode('school')}>Escolar</button>
              <button type="button" aria-pressed={academicMode === 'university'} className={academicMode === 'university' ? 'switch-active' : ''}
                onClick={() => changeMode('university')}>Universitario</button>
            </div>
            <HelpButton sectionId="general" />
            <div className="app-account-controls">
              <SyncStatusBadge />
              <button type="button" className="ghost-button app-account-button" aria-label="Cuenta" onClick={() => navigate('settings')}>
                <UserRound size={15} aria-hidden="true" /><span>Cuenta</span>
              </button>
            </div>
          </div>
        </header>
        {page === 'calendar' && <CalendarView events={events} onEventsChange={setEvents} initialEvent={calendarFocus} />}
        {page !== 'calendar' && page !== 'settings' && (
          <section className={`page-section ${schoolView || universityView ? 'academic-page' : ''}`}>
            <div className="page-heading">
              <div className="view-title">
                <h1>{headings[page].title}</h1>
                <HelpButton key={page} sectionId={headings[page].help} />
              </div>
            </div>
            {schoolView && <SchoolGrades view={schoolView} onViewChange={(view) => navigate(schoolPages[view])} />}
            {universityView && <UniGrades view={universityView} onSendSchedule={sendSchedule} />}
            {(page === 'progress' || page === 'friends') && <StudyPage page={page} events={events} />}
          </section>
        )}
        {page === 'settings' && <SettingsModal preferences={preferences} onPreferencesChange={setPreferences} />}
      </main>
    </div>
  );
}

function App() {
  const { loading, syncInitializing, workspaceVersion, syncConflict, resolvingSync, resolveSyncConflict, syncStatus } = useAuth();
  if (loading || syncInitializing) {
    return <main className="sync-startup" role="status">{loading ? 'Cargando tu espacio…' : 'Comprobando el respaldo de tu cuenta…'}</main>;
  }
  if (!syncConflict) return <Workspace key={workspaceVersion} />;

  return (
    <div className="sync-conflict-backdrop">
      <section className="sync-conflict-dialog" role="dialog" aria-modal="true" aria-labelledby="sync-conflict-title" aria-busy={resolvingSync}>
        <h2 id="sync-conflict-title">Ya tienes datos guardados en la nube</h2>
        <p>Elige qué versión usar para vincular este navegador. La opción elegida reemplazará los datos de la otra ubicación.</p>
        {syncStatus.kind === 'error' && <p className="auth-error" role="alert">{syncStatus.message}</p>}
        {resolvingSync && <p role="status">Guardando…</p>}
        <div className="sync-conflict-actions">
          <button className="ghost-button" disabled={resolvingSync} onClick={() => void resolveSyncConflict('local')}>
            Usar los datos locales
          </button>
          <button className="primary-button" disabled={resolvingSync} onClick={() => void resolveSyncConflict('cloud')}>
            Cargar los datos de la nube
          </button>
        </div>
      </section>
    </div>
  );
}

export default App;
