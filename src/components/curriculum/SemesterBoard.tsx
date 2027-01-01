import { Check, ChevronLeft, ChevronRight, GripVertical } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import { CourseReviewsLink } from '@/components/CourseReviewsLink';
import type { CurriculumCategory, CurriculumCourse } from '@/types';
import { uncategorized } from './curriculumCategories';
import type { CurriculumDestination } from './moveCurriculumCourse';
import './semesterBoard.css';

interface Props {
  courses: CurriculumCourse[];
  semesters: string[];
  categoriesById: ReadonlyMap<string, CurriculumCategory>;
  onSelect: (id: string) => void;
  onMove: (id: string, destination: CurriculumDestination) => void;
  showEdgeControls?: boolean;
}

interface Drag {
  id: string;
  pointerId: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
  bounds: DOMRect;
  active: boolean;
}

interface DragPreview {
  id: string;
  width: number;
  height: number;
  left: number;
  top: number;
}

function destinationAt(board: HTMLElement, x: number, y: number): CurriculumDestination | null {
  const hit = document.elementFromPoint(x, y);
  const lane = hit?.closest<HTMLElement>('[data-semester]');
  if (!lane?.dataset.semester || !board.contains(lane)) return null;
  const card = hit?.closest<HTMLElement>('[data-course-id]');
  const bounds = card?.getBoundingClientRect();
  const tail = lane.querySelector<HTMLElement>('[data-course-id]:last-child');
  if (!bounds) return { semester: lane.dataset.semester, anchorId: tail?.dataset.courseId, after: true };
  return { semester: lane.dataset.semester, anchorId: card?.dataset.courseId, after: y >= bounds.top + bounds.height / 2 };
}

export function SemesterBoard({ courses, semesters, categoriesById, onSelect, onMove, showEdgeControls }: Props) {
  const board = useRef<HTMLDivElement>(null);
  const previewElement = useRef<HTMLDivElement>(null);
  const interaction = useRef<{ drag: Drag | null; frame: number; suppressClick: boolean }>({
    drag: null, frame: 0, suppressClick: false,
  });
  const [dragging, setDragging] = useState<DragPreview | null>(null);
  const [target, setTarget] = useState<CurriculumDestination | null>(null);
  const [choosing, setChoosing] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const draggedCourse = courses.find(({ id }) => id === dragging?.id);

  useEffect(() => {
    const current = interaction.current;
    return () => cancelAnimationFrame(current.frame);
  }, []);

  function move(id: string, destination: CurriculumDestination) {
    const course = courses.find((item) => item.id === id);
    if (!course || destination.anchorId === id) return;
    onMove(id, destination);
    setChoosing(null);
    setNotice(course.sigla + (course.semester === destination.semester ? ' reordenado en ' : ' movido a ') + destination.semester + '.');
  }

  function trackDrag() {
    const current = interaction.current;
    const drag = current.drag;
    const area = board.current;
    if (!drag?.active || !area) return;
    if (previewElement.current) {
      const left = drag.bounds.left + drag.x - drag.startX;
      const top = drag.bounds.top + drag.y - drag.startY;
      previewElement.current.style.transform = `translate3d(${left}px, ${top}px, 0)`;
    }
    const { left, right, top, bottom } = area.getBoundingClientRect();
    if (drag.y >= top && drag.y <= bottom && drag.x >= left && drag.x <= right) {
      const edge = Math.min(54, (right - left) / 4);
      if (drag.x < left + edge) area.scrollLeft -= 12;
      else if (drag.x > right - edge) area.scrollLeft += 12;
    }
    const next = destinationAt(area, drag.x, drag.y);
    setTarget((previous) => previous?.semester === next?.semester && previous?.anchorId === next?.anchorId &&
      previous?.after === next?.after ? previous : next);
    current.frame = requestAnimationFrame(trackDrag);
  }

  function startDrag(event: PointerEvent<HTMLButtonElement>, id: string, fromHandle = false) {
    const current = interaction.current;
    if (!event.isPrimary || event.button !== 0 || current.drag) return;
    current.suppressClick = false;
    const touchHandle = event.pointerType === 'touch' && window.matchMedia('(any-pointer: coarse), (width < 768px)').matches;
    if (fromHandle !== touchHandle) return;
    const card = fromHandle
      ? event.currentTarget.closest('.semester-course-item')?.querySelector('.semester-course-card')
      : event.currentTarget;
    if (!card) return;
    current.drag = { id, pointerId: event.pointerId, startX: event.clientX, startY: event.clientY,
      x: event.clientX, y: event.clientY, bounds: card.getBoundingClientRect(), active: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function updateDrag(event: PointerEvent<HTMLButtonElement>) {
    const current = interaction.current;
    const drag = current.drag;
    if (!drag || drag.pointerId !== event.pointerId) return;
    drag.x = event.clientX;
    drag.y = event.clientY;
    if (drag.active || Math.hypot(drag.x - drag.startX, drag.y - drag.startY) < 6) return;
    drag.active = true;
    setChoosing(null);
    setDragging({
      id: drag.id, width: drag.bounds.width, height: drag.bounds.height,
      left: drag.bounds.left + drag.x - drag.startX, top: drag.bounds.top + drag.y - drag.startY,
    });
    setNotice('');
    current.frame = requestAnimationFrame(trackDrag);
  }

  function finishDrag(event: PointerEvent<HTMLButtonElement>, commit: boolean) {
    const current = interaction.current;
    const drag = current.drag;
    if (!drag || drag.pointerId !== event.pointerId) return;
    current.drag = null;
    cancelAnimationFrame(current.frame);
    if (!drag.active) return;
    current.suppressClick = true;
    const destination = commit && board.current ? destinationAt(board.current, event.clientX, event.clientY) : null;
    if (destination) move(drag.id, destination);
    setDragging(null);
    setTarget(null);
  }

  return <>
    <div className="semester-board-toolbar">
      <p className="semester-board-help">
        <span className="semester-board-mouse-help">Mantén presionada una tarjeta y arrástrala para moverla. </span>
        <span className="semester-board-touch-help">Desliza sobre las tarjetas para ver otros semestres. Arrastra desde Mover para reordenar. </span>
        Pulsa la tarjeta para editarla o usa Mover para elegir semestre.
      </p>
      {showEdgeControls && <div className="semester-board-edges" role="group" aria-label="Extremos de la malla">
        <button type="button" className="ghost-button" onClick={() => board.current?.scrollTo({ left: 0 })}>
          <ChevronLeft size={15} aria-hidden="true" /> Primer semestre
        </button>
        <button type="button" className="ghost-button" onClick={() => {
          const area = board.current;
          if (area) area.scrollTo({ left: area.scrollWidth - area.clientWidth });
        }}>Último semestre <ChevronRight size={15} aria-hidden="true" /></button>
      </div>}
    </div>
    <div role="status" className="sr-only">{notice}</div>
    <div className={'semester-board' + (dragging ? ' semester-board-dragging' : '')} ref={board}
      role="region" aria-label="Malla por semestres" tabIndex={0}>
      {semesters.map((semester) => {
        const items = courses.filter((course) => course.semester === semester);
        const credits = items.reduce((sum, course) => sum + course.credits, 0);
        return <div className={'semester-lane' + (target?.semester === semester ? ' semester-lane-target' : '')}
          data-semester={semester} key={semester}>
          <div className="semester-lane-header"><strong>{semester}</strong><span>{credits} cr</span></div>
          <div className="semester-lane-courses">
            {items.map((course) => {
              const marker = dragging?.id !== course.id && target?.anchorId === course.id ? target.after ? 'after' : 'before' : undefined;
              return <div className="semester-course-item" data-course-id={course.id} data-placement={marker}
                data-dragging={dragging?.id === course.id || undefined} key={course.id}>
                <button className="semester-course-card" type="button"
                  onPointerDown={(event) => startDrag(event, course.id)} onPointerMove={updateDrag}
                  onPointerUp={(event) => finishDrag(event, true)} onPointerCancel={(event) => finishDrag(event, false)}
                  onLostPointerCapture={(event) => finishDrag(event, false)}
                  onClick={(event) => {
                    if (event.detail === 0 || !interaction.current.suppressClick) onSelect(course.id);
                  }}>
                  <CourseCardContents course={course} category={categoriesById.get(course.block) ?? uncategorized} />
                </button>
                <div className="semester-course-actions">
                  <button className="semester-drag-handle" type="button" aria-label={`Mover ${course.sigla}`} aria-expanded={choosing === course.id}
                    onPointerDown={(event) => startDrag(event, course.id, true)} onPointerMove={updateDrag}
                    onPointerUp={(event) => finishDrag(event, true)} onPointerCancel={(event) => finishDrag(event, false)}
                    onLostPointerCapture={(event) => finishDrag(event, false)}
                    onClick={(event) => {
                      if (event.detail === 0 || !interaction.current.suppressClick) setChoosing((current) => current === course.id ? null : course.id);
                    }}>
                    <GripVertical size={15} aria-hidden="true" /> Mover</button>
                  <CourseReviewsLink code={course.sigla} />
                </div>
                {choosing === course.id && <select className="table-select" aria-label={`Semestre de ${course.sigla}`}
                  autoFocus value={course.semester} onChange={(event) => move(course.id, { semester: event.target.value })}>
                  {semesters.map((option) => <option key={option}>{option}</option>)}
                </select>}
              </div>;
            })}
            {!items.length && <span className="semester-empty">Sin ramos</span>}
          </div>
        </div>;
      })}
    </div>
    {dragging && draggedCourse && <div ref={previewElement} className="semester-course-card semester-drag-preview" aria-hidden="true"
      style={{ width: dragging.width, height: dragging.height, transform: `translate3d(${dragging.left}px, ${dragging.top}px, 0)` }}>
      <CourseCardContents course={draggedCourse} category={categoriesById.get(draggedCourse.block) ?? uncategorized} />
    </div>}
  </>;
}

function CourseCardContents({ course, category }: { course: CurriculumCourse; category: CurriculumCategory }) {
  return <>
    <span className="semester-card-top"><i style={{ background: category.color }} title={category.name} role="img" aria-label={category.name} />{course.sigla}<b>{course.credits} cr</b></span>
    <strong>{course.name}</strong>
    <small>{course.status === 'Cursado' ? <Check size={12} /> : <span className={`status-dot status-dot-${course.status.toLowerCase().replace(' ', '-')}`} />}
      {course.status}{course.note && ` · ${course.note}`}</small>
  </>;
}
