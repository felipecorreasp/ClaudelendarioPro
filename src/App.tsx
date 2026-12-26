import { useEffect, useState } from 'react';
import { CalendarView } from '@/components/CalendarView';
import { SchoolGrades } from '@/components/SchoolGrades';
import { SettingsModal } from '@/components/SettingsModal';
import { Sidebar } from '@/components/Sidebar';
import { UniGrades } from '@/components/UniGrades';
import type { SendSchedule } from '@/components/ScheduleBuilder';
import { initialEvents } from '@/data/mockData';
import { replaceScheduleEvents } from '@/lib/schedule';
import { readStoredValue, writeStoredValue } from '@/lib/storage';
import type { AcademicMode, CalendarEvent, Page, UserPreferences } from '@/types';

const calendarKey = 'claudelendario-events';
const defaultPreferences: UserPreferences = { theme: 'light', palette: 'clean', customAccent: '#e14a3b', celebration: true };

function App() {
  const [page, setPage] = useState<Page>('calendar');
  const [academicMode, setAcademicMode] = useState<AcademicMode>('school');
  const [collapsed, setCollapsed] = useState(false);
  const [events, setEvents] = useState<CalendarEvent[]>(() => readStoredValue(calendarKey, initialEvents));
  const [calendarFocus, setCalendarFocus] = useState<Pick<CalendarEvent, 'date' | 'start'>>();
  const [preferences, setPreferences] = useState<UserPreferences>(() => readStoredValue('claudelendario-preferences', defaultPreferences));

  useEffect(() => { writeStoredValue(calendarKey, events); }, [events]);
  useEffect(() => { writeStoredValue('claudelendario-preferences', preferences); }, [preferences]);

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
        onPageChange={(next) => { setCalendarFocus(undefined); setPage(next); }}
        onAcademicModeChange={setAcademicMode} />
      <main className="main-content">
        {page === 'calendar' && <CalendarView events={events} onEventsChange={setEvents} initialEvent={calendarFocus} />}
        {page === 'academic' && (
          <section className="page-section academic-page">
            <div className="page-heading">
              <div>
                <span className="eyebrow">TU PROGRESO ACADÉMICO</span>
                <h1>{academicMode === 'school' ? 'Escolar' : 'Universitario'}</h1>
                <p>{academicMode === 'school' ? 'Tus notas, NEM y camino hacia la PAES.' : 'Organiza tus ramos, créditos y avance universitario.'}</p>
              </div>
              <div className="academic-switch">
                <button className={academicMode === 'school' ? 'switch-active' : ''} onClick={() => setAcademicMode('school')}>Escolar</button>
                <button className={academicMode === 'university' ? 'switch-active' : ''} onClick={() => setAcademicMode('university')}>Universitario</button>
              </div>
            </div>
            {academicMode === 'school' ? <SchoolGrades /> : <UniGrades onSendSchedule={sendSchedule} />}
          </section>
        )}
        {page === 'settings' && <SettingsModal preferences={preferences} onPreferencesChange={setPreferences} />}
      </main>
    </div>
  );
}

export default App;
