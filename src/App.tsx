import { useEffect, useRef, useState } from 'react';
import { PanelLeftClose, PanelLeftOpen, UserRound } from 'lucide-react';
import { CalendarView } from '@/components/CalendarView';
import { StudyPage } from '@/components/calendar/StudyPage';
import { AccountSwitchDialog } from '@/components/AccountSwitchDialog';
import { removeAutomaticStudyEvents } from '@/components/calendar/studyPlan';
import { HelpButton, TutorialProvider } from '@/components/help/HelpButton';
import { WelcomeScreen } from '@/components/onboarding/WelcomeScreen';
import type { HelpSectionId } from '@/components/help/helpContent';
import { SchoolGrades } from '@/components/SchoolGrades';
import type { SchoolView } from '@/components/SchoolGrades';
import { SettingsModal } from '@/components/SettingsModal';
import { CurriculumDataRequest } from '@/components/curriculum/curriculumDataRequest';
import type { CurriculumDataAction } from '@/components/curriculum/curriculumDataRequest';
import { calendarColorStyle } from '@/components/settings/calendarColors';
import { saveAcademicTerm } from '@/components/settings/academicTerms';
import { Sidebar } from '@/components/Sidebar';
import { MobileNavigation } from '@/components/MobileNavigation';
import { SyncStatusBadge } from '@/components/SyncStatusBadge';
import { SyncReviewDialog } from '@/components/SyncReviewDialog';
import { UniGrades } from '@/components/UniGrades';
import type { UniversityView } from '@/components/UniGrades';
import { useAuth } from '@/context/useAuth';
import type { SendSchedule } from '@/components/ScheduleBuilder';
import { initialEvents, removeCalendarDemoEvents } from '@/data/mockData';
import { readNavigationPreference, writeNavigationPreference } from '@/lib/navigationPreferences';
import { replaceScheduleEvents } from '@/lib/schedule';
import { readStoredValue, writeStoredValue } from '@/lib/storage';
import { paletteAccents, themeStyle } from '@/lib/theme';
import type { AcademicMode, CalendarEvent, Page, UserPreferences } from '@/types';
import './navigation.css';

const calendarKey = 'claudelendario-events';
const modeKey = 'claudelendario-academic-mode';
const desktopNavigationQuery = '(min-width: 768px)';
const defaultPreferences: UserPreferences = { theme: 'light', palette: 'clean', customAccent: paletteAccents.clean, celebration: true };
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

function isPage(value: string | null): value is Page {
  return value === 'calendar' || value === 'settings' ||
    (value !== null && Object.prototype.hasOwnProperty.call(headings, value));
}

function Workspace({ onRestored, restored }: { onRestored: () => void; restored: boolean }) {
  const [savedMode] = useState(() => readStoredValue<AcademicMode | null>(modeKey, null));
  const [welcome, setWelcome] = useState(() => savedMode !== 'school' && savedMode !== 'university' &&
    readNavigationPreference('onboarding') !== 'completed');
  const [createFirstEvent, setCreateFirstEvent] = useState(false);
  const [page, setPage] = useState<Page>(() => {
    const previous = readNavigationPreference('page');
    return isPage(previous) ? previous : 'calendar';
  });
  const [academicMode, setAcademicMode] = useState<AcademicMode>(() => {
    if (universityViews[page]) return 'university';
    if (schoolViews[page]) return 'school';
    return savedMode === 'university' ? 'university' : 'school';
  });
  const [collapsed, setCollapsed] = useState(() => readNavigationPreference('sidebar') === 'collapsed');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [curriculumDataAction, setCurriculumDataAction] = useState<CurriculumDataAction | null>(null);
  const [showRestoreNotice, setShowRestoreNotice] = useState(restored);
  const drawerRef = useRef<HTMLDialogElement>(null);
  const [events, setEvents] = useState<CalendarEvent[]>(() =>
    removeAutomaticStudyEvents(removeCalendarDemoEvents(readStoredValue(calendarKey, initialEvents))));
  const [calendarFocus, setCalendarFocus] = useState<Pick<CalendarEvent, 'date' | 'start'>>();
  const [preferences, setPreferences] = useState<UserPreferences>(() => readStoredValue('claudelendario-preferences', defaultPreferences));

  useEffect(() => { if (!welcome) writeStoredValue(calendarKey, events); }, [events, welcome]);
  useEffect(() => { if (!welcome) writeStoredValue('claudelendario-preferences', preferences); }, [preferences, welcome]);
  useEffect(() => { if (!welcome) writeStoredValue(modeKey, academicMode); }, [academicMode, welcome]);
  useEffect(() => {
    if (!drawerOpen) return;
    const drawer = drawerRef.current;
    if (!drawer) return;
    const desktop = window.matchMedia(desktopNavigationQuery);
    const closeOnDesktop = () => { if (desktop.matches) setDrawerOpen(false); };
    if (desktop.matches) {
      closeOnDesktop();
      return;
    }
    drawer.showModal();
    desktop.addEventListener('change', closeOnDesktop);
    return () => {
      desktop.removeEventListener('change', closeOnDesktop);
      drawer.close();
    };
  }, [drawerOpen]);

  const schoolView = schoolViews[page];
  const universityView = universityViews[page];

  const openPage = (next: Page) => {
    writeNavigationPreference('page', next);
    setPage(next);
  };

  const navigate = (next: Page) => {
    setCurriculumDataAction(null);
    setCreateFirstEvent(false);
    setShowRestoreNotice(false);
    setCalendarFocus(undefined);
    openPage(next);
  };

  const finishWelcome = (mode: AcademicMode, takeFirstStep: boolean) => {
    const importCurriculum = takeFirstStep && mode === 'university';
    writeStoredValue(modeKey, mode);
    setAcademicMode(mode);
    setCurriculumDataAction(importCurriculum ? 'import' : null);
    setCreateFirstEvent(takeFirstStep && mode === 'school');
    openPage(importCurriculum ? 'curriculum' : 'calendar');
    writeNavigationPreference('onboarding', 'completed');
    setWelcome(false);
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
    openPage('calendar');
  };

  const sidebarToggleLabel = collapsed ? 'Expandir barra lateral' : 'Contraer barra lateral';
  return (
    <div className="app-shell" data-theme={preferences.theme} data-palette={preferences.palette}
      data-calendar-colors={preferences.calendarColors ? '' : undefined}
      style={{ ...themeStyle(preferences), ...calendarColorStyle(preferences.calendarColors) }}>
      {welcome ? <WelcomeScreen onFinish={finishWelcome} /> : <TutorialProvider page={page} onNavigate={(next) => {
        if (schoolViews[next]) setAcademicMode('school');
        if (universityViews[next]) setAcademicMode('university');
        navigate(next);
      }}>
      <Sidebar collapsed={collapsed} page={page} academicMode={academicMode} onPageChange={navigate} />
      <dialog ref={drawerRef} id="mobile-navigation" className="mobile-nav-drawer" aria-label="Menú principal"
        onCancel={(event) => { event.preventDefault(); setDrawerOpen(false); }}
        onClick={(event) => { if (event.target === event.currentTarget) setDrawerOpen(false); }}>
        {drawerOpen && <Sidebar page={page} academicMode={academicMode}
          onClose={() => setDrawerOpen(false)}
          onPageChange={(next) => { navigate(next); setDrawerOpen(false); }} />}
      </dialog>
      <main className="main-content app-main">
        <header className="app-topbar">
          <div className="app-topbar-controls">
            <button type="button" className="icon-button app-sidebar-toggle" aria-label={sidebarToggleLabel} title={sidebarToggleLabel}
              aria-expanded={!collapsed} aria-controls="desktop-sidebar" onClick={() => {
                writeNavigationPreference('sidebar', collapsed ? 'expanded' : 'collapsed');
                setCollapsed(!collapsed);
              }}>
              {collapsed ? <PanelLeftOpen size={18} aria-hidden="true" /> : <PanelLeftClose size={18} aria-hidden="true" />}
            </button>
            <div className="academic-switch" role="group" aria-label="Modo académico">
              <button type="button" aria-pressed={academicMode === 'school'} className={academicMode === 'school' ? 'switch-active' : ''}
                onClick={() => changeMode('school')}>Escolar</button>
              <button type="button" aria-pressed={academicMode === 'university'} className={academicMode === 'university' ? 'switch-active' : ''}
                onClick={() => changeMode('university')}>Universitario</button>
            </div>
            <div className="app-account-controls">
              <SyncStatusBadge />
              <HelpButton sectionId="general" />
              <button type="button" className="ghost-button app-account-button" aria-label="Cuenta" onClick={() => navigate('settings')}>
                <UserRound size={15} aria-hidden="true" /><span>Cuenta</span>
              </button>
            </div>
          </div>
        </header>
        {page === 'calendar' && <CalendarView events={events} onEventsChange={setEvents} initialEvent={calendarFocus} createOnOpen={createFirstEvent} />}
        {page !== 'calendar' && page !== 'settings' && (
          <section className={`page-section ${schoolView || universityView ? 'academic-page' : ''}`}>
            <div className="page-heading">
              <div className="view-title">
                <h1>{headings[page].title}</h1>
                <HelpButton key={page} sectionId={headings[page].help} />
              </div>
            </div>
            {schoolView && <SchoolGrades view={schoolView} onViewChange={(view) => navigate(schoolPages[view])} />}
            {universityView && <CurriculumDataRequest.Provider value={curriculumDataAction}>
              <UniGrades view={universityView} onSendSchedule={sendSchedule} />
            </CurriculumDataRequest.Provider>}
            {(page === 'progress' || page === 'friends') && <StudyPage page={page} events={events} />}
          </section>
        )}
        {page === 'settings' && <SettingsModal preferences={preferences} onPreferencesChange={setPreferences}
          events={events} onSaveTerm={(term) => setEvents((current) => saveAcademicTerm(current, term))}
          onOpenDataDestination={(destination, action) => {
            navigate(destination);
            setAcademicMode(destination === 'school-grades' ? 'school' : 'university');
            setCurriculumDataAction(destination === 'curriculum' ? action ?? null : null);
          }} onRestored={onRestored} restored={showRestoreNotice} />}
      </main>
      <MobileNavigation mode={academicMode} page={page} moreOpen={drawerOpen} onNavigate={navigate} onMore={() => setDrawerOpen(true)} />
      </TutorialProvider>}
    </div>
  );
}

function App() {
  const { accountSwitch, loading, syncInitializing, workspaceVersion, syncReview } = useAuth();
  const [restoration, setRestoration] = useState({ count: 0, workspaceVersion: -1 });
  const localTheme = loading || syncInitializing || syncReview || accountSwitch
    ? readStoredValue('claudelendario-preferences', defaultPreferences)
    : defaultPreferences;
  const theme = { 'data-theme': localTheme.theme, 'data-palette': localTheme.palette, style: themeStyle(localTheme) };
  if (accountSwitch) return <div className="app-theme" {...theme}><AccountSwitchDialog /></div>;
  if (loading || syncInitializing) {
    return <div className="app-theme" {...theme}>
      <main className="sync-startup" role="status">{loading ? 'Cargando tu espacio…' : 'Comprobando el respaldo de tu cuenta…'}</main>
    </div>;
  }
  return <>
    {syncReview?.kind !== 'conflict' && <Workspace key={`${workspaceVersion}:${restoration.count}`}
      restored={restoration.workspaceVersion === workspaceVersion}
      onRestored={() => setRestoration((current) => ({ count: current.count + 1, workspaceVersion }))} />}
    {syncReview && <div className="app-theme" {...theme}><SyncReviewDialog key={syncReview.version} review={syncReview} /></div>}
  </>;
}

export default App;
