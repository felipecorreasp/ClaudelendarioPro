import { ChevronLeft, ChevronRight, MapPin, Plus, Search, SlidersHorizontal } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { readStoredValue, writeStoredValue } from '@/lib/storage';
import type { CalendarEvent, CalendarViewMode } from '@/types';

interface CalendarViewProps {
  events: CalendarEvent[];
  onEventsChange: (events: CalendarEvent[]) => void;
  initialEvent?: Pick<CalendarEvent, 'date' | 'start'>;
}

type Category = CalendarEvent['category'];
type OpenSlot = (date: string, hour?: number) => void;

const categories: Category[] = ['Clases', 'Evaluaciones', 'Personal'];
const viewLabels: Record<CalendarViewMode, string> = { day: 'Día', week: 'Semana', month: 'Mes' };
const views: CalendarViewMode[] = ['day', 'week', 'month'];
const weekDays = ['LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB', 'DOM'];
const categoryColors: Record<Category, CalendarEvent['color']> = {
  Clases: 'blue',
  Evaluaciones: 'coral',
  Personal: 'yellow',
};

const monthFormatter = new Intl.DateTimeFormat('es-CL', { month: 'long' });
const weekdayFormatter = new Intl.DateTimeFormat('es-CL', { weekday: 'long' });
const dateFormatter = new Intl.DateTimeFormat('es-CL', { dateStyle: 'full' });
const filterStorageKey = 'claudelendario-hidden-calendar-categories';
const hourHeight = 64;
const hours = Array.from({ length: 24 }, (_, hour) => hour);

function dateKey(date: Date) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part) => String(part).padStart(2, '0'))
    .join('-');
}

function addDays(date: Date, days: number) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

function addMonths(date: Date, months: number) {
  const target = new Date(date.getFullYear(), date.getMonth() + months, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(date.getDate(), lastDay));
  return target;
}

function weekStart(date: Date) {
  return addDays(date, -((date.getDay() + 6) % 7));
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

function minutes(time: string) {
  const [hour, minute] = time.split(':').map(Number);
  return hour * 60 + minute;
}

function getWeekBlocks(events: CalendarEvent[]) {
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

export function CalendarView({ events, onEventsChange, initialEvent }: CalendarViewProps) {
  const [view, setView] = useState<CalendarViewMode>('week');
  const [date, setDate] = useState(() => initialEvent ? new Date(initialEvent.date + 'T12:00:00') : new Date());
  const [draft, setDraft] = useState<CalendarEvent | null>(null);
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

  const today = dateKey(new Date());
  const selectedDate = dateKey(date);
  const query = search.trim().toLocaleLowerCase('es-CL');
  const eventsByDate = new Map<string, CalendarEvent[]>();
  for (const event of events) {
    if (hiddenCategories.includes(event.category)) continue;
    if (![event.title, event.location].some((text) => text?.toLocaleLowerCase('es-CL').includes(query))) continue;
    const dayEvents = eventsByDate.get(event.date) ?? [];
    dayEvents.push(event);
    eventsByDate.set(event.date, dayEvents);
  }
  for (const dayEvents of eventsByDate.values()) {
    dayEvents.sort((first, second) => first.start.localeCompare(second.start));
  }

  const week = weekStart(date);
  const days = Array.from({ length: 7 }, (_, index) => addDays(week, index));
  const existingEvent = events.find((event) => event.id === draft?.id);

  const openNewEvent: OpenSlot = (day, hour = 10) => {
    const category = categories.find((option) => !hiddenCategories.includes(option)) ?? 'Clases';
    setDraft({
      id: crypto.randomUUID(),
      title: '',
      date: day,
      start: timeLabel(hour),
      end: hour === 23 ? '23:59' : timeLabel(hour + 1),
      category,
      color: categoryColors[category],
    });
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

  const saveEvent = (event: CalendarEvent) => {
    const savedEvent = { ...event, title: event.title.trim(), location: event.location?.trim() || undefined };
    onEventsChange(existingEvent
      ? events.map((item) => item.id === event.id ? savedEvent : item)
      : [...events, savedEvent]);
    setDate(new Date(event.date + 'T12:00:00'));
    setDraft(null);
  };

  return (
    <section className="page-section calendar-page">
      <div className="page-heading calendar-heading">
        <div>
          <span className="eyebrow">ORGANIZA TU SEMANA</span>
          <h1>Calendario</h1>
          <p>Todo lo que necesitas saber, en un solo lugar.</p>
        </div>
        <button className="primary-button" onClick={() => openNewEvent(selectedDate)}>
          <Plus size={17} />Nuevo evento
        </button>
      </div>

      <div className="calendar-toolbar">
        <div className="toolbar-group">
          <button className="today-button" onClick={() => setDate(new Date())}>Hoy</button>
          <button className="icon-button" aria-label="Período anterior" onClick={() => movePeriod(-1)}>
            <ChevronLeft size={17} />
          </button>
          <button className="icon-button" aria-label="Período siguiente" onClick={() => movePeriod(1)}>
            <ChevronRight size={17} />
          </button>
          <span className="month-label">{monthFormatter.format(date)} <strong>{date.getFullYear()}</strong></span>
        </div>
        <div className="toolbar-group">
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
          <MiniCalendar date={date} today={today} onChange={setDate} />
          <div className="filter-title"><span>Mis calendarios</span></div>
          <div className="calendar-filters">
            {categories.map((category) => (
              <label key={category} className={hiddenCategories.includes(category) ? '' : 'filter-active'}>
                <input type="checkbox" checked={!hiddenCategories.includes(category)} onChange={() => toggleCategory(category)} />
                <span aria-hidden="true" className={`filter-dot filter-${category.toLowerCase()}`} />
                {category}
                <span aria-hidden="true" className="filter-count">{events.filter((event) => event.category === category).length}</span>
              </label>
            ))}
          </div>
          <div className="study-tip"><span className="tip-icon">✦</span><div><strong>Pequeño paso</strong><p>Hoy tienes 45 min libres para avanzar en Matemática.</p></div></div>
        </aside>

        <div className="calendar-board">
          {view === 'week' && <WeekView days={days} today={today} eventsByDate={eventsByDate} onOpen={openNewEvent} onSelect={setDraft}
            scrollHour={initialEvent ? Math.max(0, Number(initialEvent.start.slice(0, 2)) - 1) : 8} />}
          {view === 'day' && <DayView date={date} events={eventsByDate.get(selectedDate) ?? []} onOpen={openNewEvent} onSelect={setDraft} />}
          {view === 'month' && <MonthView date={date} today={today} eventsByDate={eventsByDate} onOpen={openNewEvent} onSelect={setDraft} />}
        </div>
      </div>

      {draft && (
        <EventComposer
          key={draft.id}
          event={draft}
          editing={Boolean(existingEvent)}
          onChange={setDraft}
          onClose={() => setDraft(null)}
          onSave={saveEvent}
          onDelete={() => {
            onEventsChange(events.filter((event) => event.id !== draft.id));
            setDraft(null);
          }}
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
          <button type="button" aria-label="Mes anterior" onClick={() => onChange(addMonths(date, -1))}><ChevronLeft size={14} /></button>
          <button type="button" aria-label="Mes siguiente" onClick={() => onChange(addMonths(date, 1))}><ChevronRight size={14} /></button>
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
  eventsByDate: Map<string, CalendarEvent[]>;
  onOpen: OpenSlot;
  onSelect: (event: CalendarEvent) => void;
}

function WeekView({ days, today, eventsByDate, onOpen, onSelect, scrollHour }: CalendarGridProps & { days: Date[]; scrollHour: number }) {
  const timelineRef = useRef<HTMLDivElement>(null);
  const columns = days.map((day) => ({ day, blocks: getWeekBlocks(eventsByDate.get(dateKey(day)) ?? []) }));
  const gridHeight = Math.max(
    hours.length * hourHeight,
    ...columns.flatMap(({ blocks }) => blocks.map(({ top, height }) => top + height)),
  );
  const offset = -days[0].getTimezoneOffset() / 60;

  useEffect(() => {
    if (timelineRef.current) timelineRef.current.scrollTop = scrollHour * hourHeight;
  }, [scrollHour]);

  return (
    <div className="calendar-timeline" ref={timelineRef}>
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
                  key={event.id}
                  className={`calendar-event event-${event.color}`}
                  style={{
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
  events: CalendarEvent[];
  onOpen: OpenSlot;
  onSelect: (event: CalendarEvent) => void;
}) {
  const timelineRef = useRef<HTMLDivElement>(null);
  const morningRef = useRef<HTMLDivElement>(null);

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
      <div className="calendar-timeline day-timeline" ref={timelineRef}>
        {hours.map((hour) => (
          <div className="day-row" key={hour} ref={hour === 8 ? morningRef : undefined}>
            <span>{timeLabel(hour)}</span>
            <div className="calendar-slot-container">
              <button className="calendar-slot slot-fill" aria-label={`Crear evento a las ${timeLabel(hour)}`} onClick={() => onOpen(dateKey(date), hour)} />
              {events.filter((event) => Math.floor(minutes(event.start) / 60) === hour).map((event) => (
                <button key={event.id} className={`calendar-event day-event event-${event.color}`} onClick={() => onSelect(event)}>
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
              {eventsByDate.get(key)?.map((event) => (
                <button key={event.id} className={`month-event event-${event.color}`} onClick={() => onSelect(event)}>
                  <EventContent event={event} />
                </button>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function EventContent({ event, showTime }: { event: CalendarEvent; showTime?: boolean }) {
  return (
    <>
      <strong>{event.title}</strong>
      {showTime && <span>{event.start} – {event.end}</span>}
      {event.location && <small><MapPin size={11} aria-hidden="true" /><span>{event.location}</span></small>}
    </>
  );
}

function EventComposer({ event, editing, onChange, onClose, onSave, onDelete }: {
  event: CalendarEvent;
  editing: boolean;
  onChange: (event: CalendarEvent) => void;
  onClose: () => void;
  onSave: (event: CalendarEvent) => void;
  onDelete: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const updateEvent = (changes: Partial<CalendarEvent>) => {
    onChange({ ...event, ...changes });
    setError('');
  };

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    titleRef.current?.focus();
    return () => dialog?.close();
  }, []);

  const submit = (submission: FormEvent<HTMLFormElement>) => {
    submission.preventDefault();
    if (!event.title.trim()) {
      setError('Escribe un nombre para el evento.');
      return;
    }
    if (minutes(event.end) < minutes(event.start)) {
      setError('La hora de fin debe ser igual o posterior a la de inicio.');
      return;
    }
    onSave(event);
  };

  return (
    <dialog className="composer-panel" ref={dialogRef} aria-labelledby="event-composer-heading" onCancel={onClose}>
      <form onSubmit={submit}>
        <div className="composer-top">
          <h2 id="event-composer-heading">{editing ? 'Editar evento' : 'Nuevo evento'}</h2>
          <button type="button" aria-label="Cerrar" onClick={onClose}>×</button>
        </div>
        <label>Nombre del evento<input className="composer-title" ref={titleRef} required value={event.title} onChange={(input) => updateEvent({ title: input.target.value })} /></label>
        <label>Fecha<input type="date" required value={event.date} onChange={(input) => updateEvent({ date: input.target.value })} /></label>
        <div className="form-row">
          <label>Inicio<input type="time" required value={event.start} onChange={(input) => updateEvent({ start: input.target.value })} /></label>
          <label>Fin<input type="time" required value={event.end} onChange={(input) => updateEvent({ end: input.target.value })} /></label>
        </div>
        <label>Sala o ubicación<input value={event.location ?? ''} onChange={(input) => updateEvent({ location: input.target.value })} placeholder="Ej. Sala 203" /></label>
        <label>Categoría
          <select value={event.category} onChange={(input) => {
            const category = input.target.value as Category;
            updateEvent({ category, color: category === event.category ? event.color : categoryColors[category] });
          }}>
            {categories.map((category) => <option key={category}>{category}</option>)}
          </select>
        </label>
        {error && <p className="composer-error" role="alert">{error}</p>}
        <div className="composer-actions">
          {editing && <button className="delete-button" type="button" onClick={onDelete}>Eliminar</button>}
          <button className="primary-button" type="submit">Guardar</button>
        </div>
      </form>
    </dialog>
  );
}
