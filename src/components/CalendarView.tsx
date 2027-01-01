import { Bell, BookOpen, ChevronLeft, ChevronRight, CircleCheck, Download, ListTodo, MapPin, MoreHorizontal, Plus, Search, SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { CSSProperties, Dispatch, SetStateAction } from 'react';
import { readStoredValue, writeStoredValue } from '@/lib/storage';
import { activityPalette, scheduleEventActivity } from '@/lib/schedule';
import type { CalendarEvent, CalendarViewMode } from '@/types';
import { HelpButton } from './help/HelpButton';
import { StudyOverview, StudyTimerDialog, StudyToolbar } from './calendar/StudyControls';
import type { CalendarTab } from './calendar/StudyControls';
import { StudyBlockDialog } from './calendar/StudyBlockDialog';
import { StudyPriorities, StudyTasks } from './calendar/StudyPanels';
import { courseTimetablesKey, currentSchoolSchedule, schoolEvents } from './calendar/schoolTimetable';
import { addDays, dateKey, fixedEvents, minutes, newStudyBlock, studyBlocksInRange, weekStart } from './calendar/studyPlan';
import type { PlannedEvent } from './calendar/studyPlan';
import { useStudy } from './calendar/useStudy';
import { EventComposer } from './calendar/EventComposer';
import { calendarCategories as categories, categoryColors, displayEntries, entryColor, nextOccurrence, occurrenceDates } from './calendar/calendarEntries';
import type { CalendarEntry, DisplayEntry } from './calendar/calendarEntries';
import { buildCalendarFile, downloadCalendarFile } from './calendar/calendarExport';
import { studyEntries } from './calendar/studyCalendar';
import { GoogleCalendarConnectionControl } from './calendar/GoogleCalendarControls';
import { googleDisplayEntries } from './calendar/googleCalendarDisplay';
import { useGoogleCalendar } from './calendar/useGoogleCalendar';
import './calendar/study.css';
import './calendar/calendarEntries.css';
import './calendar/calendarMobile.css';

interface CalendarViewProps {
  events: CalendarEvent[];
  onEventsChange: Dispatch<SetStateAction<CalendarEvent[]>>;
  initialEvent?: Pick<CalendarEvent, 'date' | 'start'>;
  createOnOpen?: boolean;
}

type Category = CalendarEvent['category'];
type OpenSlot = (date: string, hour?: number) => void;

const viewLabels: Record<CalendarViewMode, string> = { day: 'Día', week: 'Semana', month: 'Mes' };
const views: CalendarViewMode[] = ['day', 'week', 'month'];
const weekDays = ['LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB', 'DOM'];

const monthFormatter = new Intl.DateTimeFormat('es-CL', { month: 'long' });
const shortMonthFormatter = new Intl.DateTimeFormat('es-CL', { month: 'short' });
const weekdayFormatter = new Intl.DateTimeFormat('es-CL', { weekday: 'long' });
const dateFormatter = new Intl.DateTimeFormat('es-CL', { dateStyle: 'full' });
const filterStorageKey = 'claudelendario-hidden-calendar-categories';
const hourHeight = 64;
const hours = Array.from({ length: 24 }, (_, hour) => hour);
const compactCalendarQuery = '(max-width: 767.98px)';

function observeCalendarWidth(listener: () => void) {
  const query = window.matchMedia(compactCalendarQuery);
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
}

const isCompactCalendar = () => window.matchMedia(compactCalendarQuery).matches;

function addMonths(date: Date, months: number) {
  const target = new Date(date.getFullYear(), date.getMonth() + months, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(date.getDate(), lastDay));
  return target;
}

function monthDays(date: Date) {
  const first = new Date(date.getFullYear(), date.getMonth(), 1);
  const last = new Date(date.getFullYear(), date.getMonth() + 1, 0);
  const count = Math.ceil((((first.getDay() + 6) % 7) + last.getDate()) / 7) * 7;
  return Array.from({ length: count }, (_, index) => addDays(weekStart(first), index));
}

function timeLabel(hour: number) {
  return String(hour).padStart(2, '0') + ':00';
}

function newEventDraft(day: string, category: Category, slotHour?: number) {
  const hour = slotHour ?? 10;
  return { allDayDefault: slotHour === undefined, entry: {
    id: crypto.randomUUID(), title: '', date: day, start: timeLabel(hour),
    end: hour === 23 ? '23:59' : timeLabel(hour + 1), category, color: categoryColors[category],
  } };
}

function occurrenceKey(event: DisplayEntry) {
  return event.id + (event.occurrence ? ':' + event.occurrence : '');
}

function eventColorStyle(event: CalendarEntry): CSSProperties | undefined {
  if (event.id.startsWith('google:')) return { '--calendar-entry-color': 'var(--category-google)' } as CSSProperties;
  if (event.details || event.task) return { '--calendar-entry-color': entryColor(event).hex } as CSSProperties;
  const activity = scheduleEventActivity(event);
  if (activity) return {
    '--calendar-entry-color': activityPalette[activity].hex,
    '--calendar-entry-fill': 'var(--uc-activity-fill)',
  } as CSSProperties;
}

function getWeekBlocks(events: DisplayEntry[]) {
  const blocks = events.map((event) => {
    const top = minutes(event.start) / 60 * hourHeight;
    const duration = (minutes(event.end) - minutes(event.start)) / 60 * hourHeight;
    return { event, top, height: Math.max(event.location ? 56 : 42, duration), lane: 0, lanes: 1 };
  });

  let groupStart = 0;
  let laneEnds: number[] = [];
  for (const [index, block] of blocks.entries()) {
    if (laneEnds.every((end) => end <= block.top)) {
      for (const previous of blocks.slice(groupStart, index)) previous.lanes = laneEnds.length;
      groupStart = index;
      laneEnds = [];
    }
    const freeLane = laneEnds.findIndex((end) => end <= block.top);
    block.lane = freeLane === -1 ? laneEnds.length : freeLane;
    laneEnds[block.lane] = block.top + block.height;
  }
  for (const block of blocks.slice(groupStart)) block.lanes = laneEnds.length;
  return blocks;
}

export function CalendarView({ events, onEventsChange, initialEvent, createOnOpen = false }: CalendarViewProps) {
  const entries: CalendarEntry[] = events;
  const [tab, setTab] = useState<CalendarTab>('agenda');
  const [chosenView, setView] = useState<CalendarViewMode>();
  const compact = useSyncExternalStore(observeCalendarWidth, isCompactCalendar, () => false);
  const view = chosenView ?? (compact ? 'day' : 'week');
  const [studyToolsOpen, setStudyToolsOpen] = useState(false);
  const [date, setDate] = useState(() => initialEvent ? new Date(initialEvent.date + 'T12:00:00') : new Date());
  const [school, setSchool] = useState(currentSchoolSchedule);
  const [draft, setDraft] = useState<{ entry: CalendarEntry; allDayDefault: boolean } | null>(() =>
    createOnOpen ? newEventDraft(dateKey(date), 'Personal', 10) : null);
  const [studyBlock, setStudyBlock] = useState<PlannedEvent | null>(null);
  const [exportNotice, setExportNotice] = useState('');
  const [search, setSearch] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [hiddenCategories, setHiddenCategories] = useState<Category[]>(
    () => {
      const saved = readStoredValue<Category[]>(filterStorageKey, []);
      return initialEvent ? saved.filter((category) => category !== 'Clases') : saved;
    },
  );

  useEffect(() => {
    writeStoredValue(filterStorageKey, hiddenCategories);
  }, [hiddenCategories]);

  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === courseTimetablesKey || event.key === null) setSchool(currentSchoolSchedule());
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  const currentWeekKey = dateKey(weekStart(new Date()));
  const studyCalendarEvents = useMemo(() => {
    const currentMonday = new Date(currentWeekKey + 'T12:00:00');
    const weekDays = Array.from({ length: 7 }, (_, index) => addDays(currentMonday, index));
    return [...studyEntries(entries, weekDays), ...schoolEvents(school, weekDays)];
  }, [currentWeekKey, entries, school]);
  const study = useStudy(studyCalendarEvents);
  const studyTopics = [...new Set([...entries.filter((entry) => !entry.task), ...studyCalendarEvents]
    .filter((entry) => entry.category === 'Clases' || entry.category === 'Evaluaciones')
    .map((entry) => entry.title.trim()).filter(Boolean))].sort((first, second) => first.localeCompare(second, 'es-CL'));

  const today = study.today;
  const selectedDate = dateKey(date);
  const week = weekStart(date);
  const days = Array.from({ length: 7 }, (_, index) => addDays(week, index));
  const weekSchoolEvents = schoolEvents(school, days);
  const planned = new Map<string, PlannedEvent>();
  const query = search.trim().toLocaleLowerCase('es-CL');
  const eventsByDate = new Map<string, DisplayEntry[]>();
  const displayedDays = view === 'month' ? monthDays(date) : view === 'day' ? [date] : days;
  const firstDay = new Date(displayedDays[0]);
  const afterLastDay = addDays(displayedDays[displayedDays.length - 1], 1);
  firstDay.setHours(0, 0, 0, 0);
  afterLastDay.setHours(0, 0, 0, 0);
  const google = useGoogleCalendar(firstDay.toISOString(), afterLastDay.toISOString());
  const displayedKeys = new Set(displayedDays.map(dateKey));
  const addToDate = (event: DisplayEntry) => {
    if (![event.title, event.location, event.details?.description].some((text) => text?.toLocaleLowerCase('es-CL').includes(query))) return;
    const items = eventsByDate.get(event.date) ?? [];
    items.push(event);
    eventsByDate.set(event.date, items);
  };
  for (const event of displayEntries(entries.filter((entry) => !hiddenCategories.includes(entry.category)), displayedDays)) {
    addToDate(event);
  }
  const manualBlocks = Object.values(study.state.studyBlockOverrides ?? {});
  const studyEvents = hiddenCategories.includes('Personal') ? []
    : studyBlocksInRange(study.state, dateKey(displayedDays[0]), dateKey(displayedDays[displayedDays.length - 1]));
  const visibleFixedBlocks = hiddenCategories.includes('Personal') ? []
    : displayedDays.flatMap((day) => fixedEvents(day, study.state.fixedBlocks));
  const visibleSchoolEvents = view === 'month' ? schoolEvents(school, displayedDays) : weekSchoolEvents;
  for (const event of visibleSchoolEvents) {
    if (displayedKeys.has(event.date) && !hiddenCategories.includes(event.category)) addToDate(event);
  }
  for (const event of [...visibleFixedBlocks, ...studyEvents]) {
    planned.set(event.id, event);
    addToDate(event);
  }
  const linkedIds = new Set([...entries, ...manualBlocks]
    .flatMap((entry) => entry?.googleCalendarOwnerId === google.ownerId && entry?.googleEventId ? [entry.googleEventId] : []));
  for (const event of googleDisplayEntries(google.listed.filter((event) => !linkedIds.has(event.recurringEventId ?? event.id)), displayedDays)) {
    addToDate(event);
  }
  for (const dayEvents of eventsByDate.values()) {
    dayEvents.sort((first, second) => Number(Boolean(second.allDay)) - Number(Boolean(first.allDay)) || first.start.localeCompare(second.start));
  }

  const existingEvent = events.some((event) => event.id === draft?.entry.id);
  const existingStudyBlock = Boolean(studyBlock && study.state.studyBlockOverrides?.[studyBlock.id]);
  const overviewEvents = entries.filter((entry) => !entry.task && entry.category === 'Evaluaciones').flatMap((entry) => {
    const next = entry.date >= today ? entry.date : nextOccurrence(entry, today);
    return next ? [{ ...entry, date: next }] : [];
  });

  const selectEvent = (event: CalendarEvent) => {
    google.clearMessage();
    const block = planned.get(event.id);
    if (block?.kind === 'fixed') setTab('priorities');
    else if (block?.kind === 'study') setStudyBlock(block);
    else setDraft({ entry: entries.find((item) => item.id === event.id) ?? event, allDayDefault: false });
  };

  const openNewEvent: OpenSlot = (day, slotHour) => {
    google.clearMessage();
    const category = categories.find((option) => !hiddenCategories.includes(option)) ?? 'Clases';
    setDraft(newEventDraft(day, category, slotHour));
  };

  const toggleCategory = (category: Category) => {
    setHiddenCategories((hidden) => hidden.includes(category)
      ? hidden.filter((option) => option !== category)
      : [...hidden, category]);
  };

  const movePeriod = (direction: number) => {
    setDate((current) => view === 'month'
      ? addMonths(current, direction)
      : addDays(current, direction * (view === 'week' ? 7 : 1)));
  };

  const saveEvent = (event: CalendarEntry) => {
    onEventsChange((current) => existingEvent
      ? current.map((item) => item.id === event.id
        ? { ...event, googleEventId: item.googleEventId, googleCalendarOwnerId: item.googleCalendarOwnerId } : item)
      : [...current, event]);
    setDate(new Date(event.date + 'T12:00:00'));
    setTab('agenda');
    setDraft(null);
  };

  const exportCalendar = () => {
    const currentDate = dateKey(new Date());
    const file = buildCalendarFile(entries, currentDate);
    if (file.count) downloadCalendarFile(file.text, currentDate);
    setExportNotice(file.count ? 'Se generó el archivo .ics.' : 'No hay eventos guardados desde hoy para exportar.');
  };

  const createStudyBlock = () => {
    google.clearMessage();
    setStudyBlock(newStudyBlock(selectedDate, study.state.settings));
  };

  function googleActions(entry: CalendarEntry, onLink: Parameters<typeof google.exportEntry>[1]) {
    return <div className="calendar-google-controls">
      <button type="button" className="ghost-button" disabled={!google.connected || google.busy}
        onClick={() => void google.exportEntry(entry, onLink)}>Exportar a Google Calendar</button>
      <small>{entry.googleEventId
        ? 'Vinculado. Exporta de nuevo para actualizar la copia con los cambios guardados.'
        : 'Se exporta la versión guardada.'}</small>
      {!google.connected && <GoogleCalendarConnectionControl />}
      {google.busy && <p role="status">Procesando en Google Calendar…</p>}
      {google.message && <p role={google.message.error ? 'alert' : 'status'}>{google.message.text}</p>}
    </div>;
  }

  return (
    <section className="page-section calendar-page">
      <div className="page-heading calendar-heading">
        <div>
          <span className="eyebrow">ORGANIZA TU SEMANA</span>
          <div className="view-title"><h1>Calendario</h1><HelpButton sectionId="calendario" /></div>
          <p>Todo lo que necesitas saber, en un solo lugar.</p>
        </div>
        <div className="calendar-heading-actions">
          <button className="ghost-button calendar-secondary-action calendar-study-toggle" type="button" aria-label="Estudio y tareas"
            title="Estudio y tareas" aria-expanded={studyToolsOpen} aria-controls="calendar-study-tools"
            onClick={() => setStudyToolsOpen(!studyToolsOpen)}><ListTodo size={16} aria-hidden="true" /></button>
          <button className="ghost-button calendar-secondary-action calendar-desktop-action" type="button" aria-label="Exportar .ics" title="Exportar .ics" onClick={exportCalendar}>
            <Download size={16} aria-hidden="true" /> <span>Exportar .ics</span>
          </button>
          <button className="ghost-button calendar-secondary-action calendar-desktop-action" type="button" aria-label="Agregar bloque de estudio"
            title="Reserva una fecha y hora para estudiar." aria-description="Reserva una fecha y hora para estudiar." onClick={createStudyBlock}>
            <BookOpen size={16} aria-hidden="true" /> <span>Bloque de estudio</span>
          </button>
          <details className="calendar-mobile-actions">
            <summary className="ghost-button" aria-label="Más acciones del calendario" title="Más acciones del calendario">
              <MoreHorizontal size={17} aria-hidden="true" />
            </summary>
            <div>
              <button type="button" className="ghost-button" onClick={exportCalendar}><Download size={16} aria-hidden="true" /> Exportar .ics</button>
              <button type="button" className="ghost-button" onClick={createStudyBlock}><BookOpen size={16} aria-hidden="true" /> Bloque de estudio</button>
            </div>
          </details>
          <button className="primary-button" type="button" data-tutorial="calendar-create" title="Agrega un evento puntual, una serie o una tarea a tu agenda."
            aria-description="Agrega un evento puntual, una serie o una tarea a tu agenda."
            onClick={() => openNewEvent(selectedDate, view === 'month' ? undefined : 10)}>
            <Plus size={17} aria-hidden="true" /> Crear
          </button>
        </div>
      </div>

      <div className="calendar-export-status" role="status">{exportNotice}</div>
      <CalendarReminders entries={entries} now={study.now} />
      <div id="calendar-study-tools" className="calendar-study-tools" data-open={studyToolsOpen || undefined}>
        <StudyToolbar study={study} tab={tab} onTab={(next) => { setTab(next); if (next === 'agenda') setStudyToolsOpen(false); }} />
      </div>
      {tab === 'priorities' && <StudyPriorities study={study} />}
      {tab === 'tasks' && <>
        <CalendarTasks entries={entries} onSelect={selectEvent} onToggle={(entry) => onEventsChange(entries.map((item) =>
          item.id === entry.id && item.task ? { ...item, task: { ...item.task, completed: !item.task.completed } } : item))} />
        <StudyTasks study={study} />
      </>}
      {tab === 'agenda' && <>
        <div className="calendar-study-overview">
          <StudyOverview study={study} plan={study.currentPlan} events={overviewEvents} onSelect={selectEvent} />
        </div>
        <div className="calendar-toolbar">
          <div className="toolbar-group calendar-date-controls">
            <button className="today-button" onClick={() => setDate(new Date())}>Hoy</button>
            <button className="icon-button" aria-label="Período anterior" onClick={() => movePeriod(-1)}>
              <ChevronLeft size={17} />
            </button>
            <button className="icon-button" aria-label="Período siguiente" onClick={() => movePeriod(1)}>
              <ChevronRight size={17} />
            </button>
            <span className="month-label">
              <span className="calendar-month-long">{monthFormatter.format(date)}</span>
              <span className="calendar-month-short">{shortMonthFormatter.format(date)}</span> <strong>{date.getFullYear()}</strong>
            </span>
          </div>
          <div className="toolbar-group calendar-view-controls">
            <div className="search-field">
              <Search size={15} />
              <input aria-label="Buscar eventos" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar" />
            </div>
            <div className="view-switcher">
              {views.map((option) => (
                <button key={option} aria-pressed={view === option} className={view === option ? 'view-active' : ''} onClick={() => setView(option)}>
                  {viewLabels[option]}
                </button>
              ))}
            </div>
            <select className="calendar-mobile-view" aria-label="Vista del calendario" value={view}
              onChange={(event) => setView(event.target.value as CalendarViewMode)}>
              {views.map((option) => <option key={option} value={option}>{viewLabels[option]}</option>)}
            </select>
            <button
              className="icon-button calendar-filter-toggle"
              aria-label="Filtros del calendario"
              aria-expanded={filtersOpen}
              aria-controls="calendar-mini-panel"
              onClick={() => setFiltersOpen(!filtersOpen)}
            >
              <SlidersHorizontal size={16} />
            </button>
          </div>
        </div>

        <div className="calendar-layout">
          <aside id="calendar-mini-panel" className={'calendar-mini-panel' + (filtersOpen ? ' calendar-panel-open' : '')}>
            <div className="search-field calendar-mobile-search">
              <Search size={15} aria-hidden="true" />
              <input aria-label="Buscar eventos" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar eventos" />
            </div>
            <MiniCalendar date={date} today={today} onChange={setDate} />
            <div className="filter-title"><span>Mis calendarios</span></div>
            <div className="calendar-filters">
              {categories.map((category) => (
                <label key={category} className={hiddenCategories.includes(category) ? '' : 'filter-active'}>
                  <input type="checkbox" checked={!hiddenCategories.includes(category)} onChange={() => toggleCategory(category)} />
                  <span aria-hidden="true" className={`filter-dot filter-${category.toLowerCase()}`} />
                  {category}
                  <span aria-hidden="true" className="filter-count">{events.filter((event) => event.category === category).length +
                    (category === 'Personal' ? manualBlocks.filter(Boolean).length + study.state.fixedBlocks.length : 0)}</span>
                </label>
              ))}
              <label className={google.visible && google.connected ? 'filter-active' : ''}>
                <input type="checkbox" checked={google.visible && google.connected} disabled={!google.connected}
                  onChange={(event) => google.setVisible(event.target.checked)} />
                <span aria-hidden="true" className="filter-dot calendar-google-dot" />
                Mostrar mis eventos de Google Calendar
              </label>
            </div>
            {!google.connected && <GoogleCalendarConnectionControl />}
            {google.loading && <p role="status">Cargando eventos de Google Calendar…</p>}
            {google.listError && <p role="alert">{google.listError}</p>}
          </aside>

          <div className="calendar-board">
            {view === 'week' && <WeekView days={days} today={today} eventsByDate={eventsByDate} onOpen={openNewEvent} onSelect={selectEvent}
              scrollHour={initialEvent ? Math.max(0, Number(initialEvent.start.slice(0, 2)) - 1) : 8} />}
            {view === 'day' && <DayView date={date} events={eventsByDate.get(selectedDate) ?? []} onOpen={openNewEvent} onSelect={selectEvent} />}
            {view === 'month' && <MonthView date={date} today={today} eventsByDate={eventsByDate} onOpen={openNewEvent} onSelect={selectEvent} />}
          </div>
        </div>
      </>}

      {study.timerOpen && <StudyTimerDialog study={study} topics={studyTopics} />}
      {studyBlock && <StudyBlockDialog key={studyBlock.id} block={studyBlock} creating={!existingStudyBlock} busy={google.busy}
        externalActions={existingStudyBlock && googleActions(studyBlock, (link) => {
          const linked = { ...studyBlock, ...link };
          study.setState((current) => ({ ...current, studyBlockOverrides: { ...current.studyBlockOverrides, [linked.id]: linked } }));
          setStudyBlock(linked);
        })}
        onClose={() => setStudyBlock(null)}
        onStart={() => {
          setStudyBlock(null);
          study.openTimer(studyBlock.title, minutes(studyBlock.end) - minutes(studyBlock.start));
        }}
        onSave={(block) => {
          study.setState((current) => ({ ...current, studyBlockOverrides: { ...current.studyBlockOverrides, [studyBlock.id]: {
            ...block, googleEventId: studyBlock.googleEventId, googleCalendarOwnerId: studyBlock.googleCalendarOwnerId,
          } } }));
          setDate(new Date(block.date + 'T12:00:00'));
          setTab('agenda');
          if (!existingStudyBlock) setHiddenCategories((current) => current.filter((category) => category !== 'Personal'));
          setStudyBlock(null);
          study.setNotice(existingStudyBlock ? 'Bloque de estudio actualizado.' : 'Bloque de estudio agregado.');
        }}
        onDelete={() => void google.removeEntry(studyBlock, () => {
          study.setState((current) => {
            const studyBlockOverrides = { ...current.studyBlockOverrides };
            delete studyBlockOverrides[studyBlock.id];
            return { ...current, studyBlockOverrides };
          });
          setStudyBlock(null);
          study.setNotice('Bloque de estudio eliminado.');
        })} />}
      {draft && (
        <EventComposer
          key={draft.entry.id}
          entry={draft.entry}
          readOnly={draft.entry.id.startsWith('school:') || draft.entry.id.startsWith('google:')}
          fromGoogle={draft.entry.id.startsWith('google:')}
          busy={google.busy}
          externalActions={existingEvent && googleActions(draft.entry, (link) => {
            onEventsChange((current) => current.map((event) => event.id === draft.entry.id ? { ...event, ...link } : event));
            setDraft((current) => current?.entry.id === draft.entry.id ? { ...current, entry: { ...current.entry, ...link } } : current);
          })}
          editing={existingEvent}
          allDayDefault={draft.allDayDefault}
          onClose={() => setDraft(null)}
          onSave={saveEvent}
          onDelete={() => void google.removeEntry(draft.entry, () => {
            onEventsChange((current) => current.filter((event) => event.id !== draft.entry.id));
            setDraft(null);
          })}
        />
      )}
    </section>
  );
}

function MiniCalendar({ date, today, onChange }: { date: Date; today: string; onChange: (date: Date) => void }) {
  return (
    <div className="mini-calendar">
      <div className="mini-header">
        <strong>{monthFormatter.format(date)} {date.getFullYear()}</strong>
        <div>
          <button type="button" className="icon-button icon-compact" aria-label="Mes anterior" onClick={() => onChange(addMonths(date, -1))}><ChevronLeft size={14} /></button>
          <button type="button" className="icon-button icon-compact" aria-label="Mes siguiente" onClick={() => onChange(addMonths(date, 1))}><ChevronRight size={14} /></button>
        </div>
      </div>
      <div className="mini-week">{weekDays.map((day) => <span key={day}>{day[0]}</span>)}</div>
      <div className="mini-grid">
        {monthDays(date).map((day) => {
          const key = dateKey(day);
          return (
            <button
              key={key}
              aria-label={dateFormatter.format(day)}
              aria-pressed={key === dateKey(date)}
              aria-current={key === today ? 'date' : undefined}
              className={key === today ? 'mini-today' : day.getMonth() !== date.getMonth() ? 'mini-muted' : ''}
              onClick={() => onChange(day)}
            >
              {day.getDate()}
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface CalendarGridProps {
  today: string;
  eventsByDate: Map<string, DisplayEntry[]>;
  onOpen: OpenSlot;
  onSelect: (event: CalendarEvent) => void;
}

function WeekView({ days, today, eventsByDate, onOpen, onSelect, scrollHour }: CalendarGridProps & { days: Date[]; scrollHour: number }) {
  const timelineRef = useRef<HTMLDivElement>(null);
  const columns = days.map((day) => {
    const events = eventsByDate.get(dateKey(day)) ?? [];
    return { day, allDay: events.filter((event) => event.allDay), blocks: getWeekBlocks(events.filter((event) => !event.allDay)) };
  });
  const gridHeight = Math.max(
    hours.length * hourHeight,
    ...columns.flatMap(({ blocks }) => blocks.map(({ top, height }) => top + height)),
  );
  const offset = -days[0].getTimezoneOffset() / 60;

  useEffect(() => {
    if (timelineRef.current) timelineRef.current.scrollTop = scrollHour * hourHeight;
  }, [scrollHour]);

  return (
    <div className="calendar-timeline calendar-week-timeline" ref={timelineRef} role="region" aria-label="Grilla semanal" tabIndex={0}>
      <div className="week-header">
        <div className="timezone">GMT{offset >= 0 ? '+' : '−'}{Math.abs(offset)}</div>
        {days.map((day, index) => (
          <button
            key={dateKey(day)}
            className={dateKey(day) === today ? 'current-day' : ''}
            aria-label={`Crear evento el ${dateFormatter.format(day)}`}
            onClick={() => onOpen(dateKey(day))}
          >
            <span>{weekDays[index]}</span><strong>{day.getDate()}</strong>
          </button>
        ))}
      </div>
      {columns.some(({ allDay }) => allDay.length > 0) && <div className="calendar-all-day-week">
        <span>Todo el día</span>
        {columns.map(({ day, allDay }) => <div key={dateKey(day)} className="calendar-all-day-cell">
          {allDay.map((event) => <EntryChip key={occurrenceKey(event)} event={event} onSelect={onSelect} />)}
        </div>)}
      </div>}
      <div className="week-grid" style={{ minHeight: gridHeight }}>
        <div className="time-column">{hours.map((hour) => <span key={hour}>{timeLabel(hour)}</span>)}</div>
        {columns.map(({ day, blocks }) => {
          const key = dateKey(day);
          const label = dateFormatter.format(day);
          return (
            <div className="day-column" key={key}>
              {hours.map((hour) => (
                <button className="hour-line calendar-slot" key={hour} aria-label={`Crear evento el ${label} a las ${timeLabel(hour)}`} onClick={() => onOpen(key, hour)} />
              ))}
              {blocks.map(({ event, top, height, lane, lanes }) => (
                <button
                  key={occurrenceKey(event)}
                  className={`calendar-event event-${event.color}`}
                  style={{
                    ...eventColorStyle(event),
                    top,
                    height,
                    left: `calc(${lane / lanes * 100}% + 4px)`,
                    right: `calc(${(lanes - lane - 1) / lanes * 100}% + 4px)`,
                  }}
                  title={[event.title, event.location].filter(Boolean).join(' · ')}
                  onClick={() => onSelect(event)}
                >
                  <EventContent event={event} showTime />
                </button>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function DayView({ date, events, onOpen, onSelect }: {
  date: Date;
  events: DisplayEntry[];
  onOpen: OpenSlot;
  onSelect: (event: CalendarEvent) => void;
}) {
  const timelineRef = useRef<HTMLDivElement>(null);
  const morningRef = useRef<HTMLDivElement>(null);
  const allDay = events.filter((event) => event.allDay);

  useEffect(() => {
    if (timelineRef.current && morningRef.current) timelineRef.current.scrollTop = morningRef.current.offsetTop;
  }, []);

  return (
    <div className="day-view">
      <div className="day-view-title">
        <span>{weekdayFormatter.format(date)}</span>
        <strong>{date.getDate()}</strong>
        <small>de {monthFormatter.format(date)}</small>
      </div>
      {allDay.length > 0 && <div className="calendar-all-day-list">
        <span>Todo el día</span>
        {allDay.map((event) => <EntryChip key={occurrenceKey(event)} event={event} onSelect={onSelect} />)}
      </div>}
      <div className="calendar-timeline day-timeline" ref={timelineRef}>
        {hours.map((hour) => (
          <div className="day-row" key={hour} ref={hour === 8 ? morningRef : undefined}>
            <span>{timeLabel(hour)}</span>
            <div className="calendar-slot-container">
              <button className="calendar-slot slot-fill" aria-label={`Crear evento a las ${timeLabel(hour)}`} onClick={() => onOpen(dateKey(date), hour)} />
              {events.filter((event) => !event.allDay && Math.floor(minutes(event.start) / 60) === hour).map((event) => (
                <button key={occurrenceKey(event)} className={`calendar-event day-event event-${event.color}`} style={eventColorStyle(event)} onClick={() => onSelect(event)}>
                  <EventContent event={event} showTime />
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function MonthView({ date, today, eventsByDate, onOpen, onSelect }: CalendarGridProps & { date: Date }) {
  return (
    <div className="month-view">
      <div className="month-week-labels">{weekDays.map((day) => <span key={day}>{day}</span>)}</div>
      <div className="month-cells">
        {monthDays(date).map((day) => {
          const key = dateKey(day);
          const monthClass = key === today ? ' month-current' : day.getMonth() !== date.getMonth() ? ' month-adjacent' : '';
          return (
            <div className={`month-cell calendar-slot-container${monthClass}`} key={key}>
              <button className="calendar-slot slot-fill" aria-label={`Crear evento el ${dateFormatter.format(day)}`} onClick={() => onOpen(key)} />
              <span>{day.getDate()}</span>
              {eventsByDate.get(key)?.map((event) => <EntryChip key={occurrenceKey(event)} event={event} onSelect={onSelect} />)}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function EntryChip({ event, onSelect }: { event: DisplayEntry; onSelect: (event: CalendarEvent) => void }) {
  const completed = event.task?.completed;
  return <button type="button" className={`month-event event-${event.color}`} data-completed={completed || undefined}
    style={eventColorStyle(event)} aria-label={event.task ? `${event.title}, ${completed ? 'tarea completada' : 'tarea pendiente'}` : undefined}
    title={event.title} onClick={() => onSelect(event)}>
    {event.task && <CircleCheck size={13} aria-hidden="true" />}
    <EventContent event={event} />
  </button>;
}

function EventContent({ event, showTime }: { event: DisplayEntry; showTime?: boolean }) {
  return (
    <>
      <strong>{event.title}</strong>
      {event.id.startsWith('google:') && <small>Google Calendar</small>}
      {showTime && <span>{event.start} – {event.end === '24:00' ? '00:00' : event.end}</span>}
      {event.location && <small><MapPin size={11} aria-hidden="true" /><span>{event.location}</span></small>}
    </>
  );
}

function CalendarTasks({ entries, onSelect, onToggle }: {
  entries: CalendarEntry[];
  onSelect: (entry: CalendarEntry) => void;
  onToggle: (entry: CalendarEntry) => void;
}) {
  const tasks = entries.filter((entry) => entry.task).sort((a, b) => a.date.localeCompare(b.date));
  return <section className="calendar-task-list">
    <h2>Tareas del calendario</h2>
    {tasks.length ? <ul>{tasks.map((entry) => (
      <li key={entry.id} style={eventColorStyle(entry)} data-completed={entry.task?.completed || undefined}>
        <input type="checkbox" aria-label={entry.title + ' completada'} checked={entry.task?.completed ?? false}
          onChange={() => onToggle(entry)} />
        <button type="button" onClick={() => onSelect(entry)}>{entry.title}</button>
        <small>{dateFormatter.format(new Date(entry.date + 'T12:00:00'))} · {entry.task?.duration} min</small>
      </li>
    ))}</ul> : <p>Todavía no hay tareas con fecha límite.</p>}
  </section>;
}

function CalendarReminders({ entries, now }: { entries: CalendarEntry[]; now: number }) {
  const announced = useRef(new Set<string>());
  const previousCheck = useRef(now - 60_000);
  const [notices, setNotices] = useState<{ key: string; title: string }[]>([]);
  useEffect(() => {
    const from = previousCheck.current;
    previousCheck.current = now;
    const due = entries.flatMap((entry) => {
      const reminder = entry.details?.reminders.overrides[0];
      if (!reminder) return [];
      const lead = reminder.minutes * 60_000;
      const firstDay = dateKey(new Date(from + lead));
      const lastDay = dateKey(new Date(now + lead));
      return occurrenceDates(entry, firstDay, lastDay).flatMap((date) => {
        const start = entry.details?.start;
        const time = start?.date ? '00:00' : entry.start;
        const dateTime = date === entry.date && start?.dateTime ? start.dateTime : date + 'T' + time;
        const trigger = new Date(dateTime).getTime() - lead;
        const key = entry.id + ':' + trigger;
        if (trigger < from || trigger > now || announced.current.has(key)) return [];
        announced.current.add(key);
        return [{ key, title: entry.title }];
      });
    });
    if (due.length) setNotices((current) => [...current, ...due]);
  }, [entries, now]);

  return <div className="calendar-reminders" role="status">
    {notices.map(({ key, title }) => <div className="study-notice" key={key}>
      <Bell size={16} aria-hidden="true" /><span>Recordatorio · {title}</span>
      <button type="button" className="icon-button" aria-label={'Cerrar recordatorio de ' + title}
        onClick={() => setNotices((current) => current.filter((notice) => notice.key !== key))}><X size={16} /></button>
    </div>)}
  </div>;
}
