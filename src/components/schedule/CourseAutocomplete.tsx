import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent, Ref } from 'react';
import { normalizeLookup } from '@/lib/buscacursos';
import { findCourseSuggestions } from './courseSuggestions';
import type { CourseSuggestion, LocalCourseCatalog } from './courseSuggestions';
import './courseAutocomplete.css';

interface Props {
  label: string;
  value: string;
  placeholder: string;
  catalog: LocalCourseCatalog;
  inputRef?: Ref<HTMLInputElement>;
  required?: boolean;
  disabled?: boolean;
  multipleQueries?: boolean;
  onChange: (value: string) => void;
  onSelect: (suggestion: CourseSuggestion) => void;
}

export function CourseAutocomplete({ label, value, placeholder, catalog, inputRef, required, disabled, multipleQueries, onChange, onSelect }: Props) {
  const id = useId();
  const listId = `${id}-suggestions`;
  const root = useRef<HTMLDivElement>(null);
  const activeOption = useRef<HTMLLIElement>(null);
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(-1);
  const [settled, setSettled] = useState('');
  const query = normalizeLookup(multipleQueries ? value.slice(value.lastIndexOf(',') + 1) : value);
  const courses = catalog.status === 'ready' ? catalog.courses : null;
  const suggestions = useMemo(() => courses && query === settled
    ? findCourseSuggestions(courses, settled) : [], [courses, query, settled]);
  const expanded = open && Boolean(query) && !disabled;
  const active = expanded && highlighted >= 0 && highlighted < suggestions.length ? highlighted : -1;

  useEffect(() => {
    if (!query) {
      setSettled('');
      return;
    }
    const timer = window.setTimeout(() => setSettled(query), 125);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => { setHighlighted(-1); }, [suggestions]);

  useEffect(() => {
    if (!expanded) return;
    function handleOutside(event: PointerEvent) {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener('pointerdown', handleOutside);
    return () => document.removeEventListener('pointerdown', handleOutside);
  }, [expanded]);

  useEffect(() => { activeOption.current?.scrollIntoView({ block: 'nearest' }); }, [active]);

  function choose(suggestion: CourseSuggestion) {
    onSelect(suggestion);
    setOpen(false);
    setHighlighted(-1);
  }

  function handleKeys(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Escape' && expanded) {
      event.preventDefault();
      setOpen(false);
      setHighlighted(-1);
    } else if (event.key === 'Enter' && active >= 0) {
      event.preventDefault();
      choose(suggestions[active]);
    } else if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && query) {
      event.preventDefault();
      setOpen(true);
      if (!suggestions.length) return;
      const last = suggestions.length - 1;
      setHighlighted(event.key === 'ArrowDown'
        ? (active >= last ? 0 : active + 1)
        : (active <= 0 ? last : active - 1));
    }
  }

  const status = catalog.status === 'unavailable' ? 'Este semestre no tiene catálogo local.'
    : catalog.status === 'error' ? 'No se pudo cargar el catálogo local.'
      : catalog.status === 'loading' || query !== settled ? 'Buscando sugerencias…'
        : 'Sin coincidencias en este semestre.';

  return <div className="uc-course-autocomplete" ref={root} onBlur={(event) => {
    if (!event.currentTarget.contains(event.relatedTarget)) {
      setOpen(false);
      setHighlighted(-1);
    }
  }}>
    <label htmlFor={id}>{label}</label>
    <input id={id} ref={inputRef} role="combobox" aria-autocomplete="list" aria-expanded={expanded}
      aria-controls={expanded ? listId : undefined} aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
      autoComplete="off" value={value} placeholder={placeholder} required={required} disabled={disabled}
      onFocus={() => setOpen(true)} onClick={() => setOpen(true)} onKeyDown={handleKeys}
      onChange={(event) => { onChange(event.target.value); setOpen(true); setHighlighted(-1); }} />
    {expanded && <div className="uc-suggestion-popup">
      <ul id={listId} role="listbox" aria-label="Cursos sugeridos">
        {suggestions.map((suggestion, index) => {
          const { course, section } = suggestion;
          return <li key={course.sigla} ref={active === index ? activeOption : undefined} id={`${listId}-${index}`}
            role="option" aria-selected={active === index} onMouseDown={(event) => event.preventDefault()}
            onClick={() => choose(suggestion)}>
            <strong>{course.sigla}</strong>
            <span><span aria-hidden="true">— </span>{course.nombre}
              {section && <small>{section.seccion && `Sección ${section.seccion} · `}NRC {section.nrc}</small>}
            </span>
          </li>;
        })}
      </ul>
      {!suggestions.length && <p role="status">{status}</p>}
    </div>}
  </div>;
}
