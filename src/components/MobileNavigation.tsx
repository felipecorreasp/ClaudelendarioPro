import { BookOpen, CalendarDays, Clock3, LayoutGrid, MoreHorizontal, Target } from 'lucide-react';
import type { AcademicMode, Page } from '@/types';

export function MobileNavigation({ mode, page, moreOpen, onNavigate, onMore }: {
  mode: AcademicMode;
  page: Page;
  moreOpen: boolean;
  onNavigate: (page: Page) => void;
  onMore: () => void;
}) {
  const school = mode === 'school';
  const items = [
    { page: 'calendar', label: 'Calendario', Icon: CalendarDays },
    { page: school ? 'school-grades' : 'university-grades', label: 'Notas', Icon: BookOpen },
    { page: school ? 'paes' : 'curriculum', label: school ? 'PAES' : 'Malla', Icon: school ? Target : LayoutGrid },
    { page: school ? 'school-schedule' : 'schedule', label: 'Horario', Icon: Clock3 },
  ] satisfies { page: Page; label: string; Icon: typeof CalendarDays }[];

  return <nav className="mobile-bottom-nav" aria-label="Navegación móvil">
    {items.map(({ page: destination, label, Icon }) => (
      <button type="button" key={destination} className="mobile-nav-item" aria-current={page === destination ? 'page' : undefined}
        onClick={() => onNavigate(destination)}>
        <Icon size={19} aria-hidden="true" /><span>{label}</span>
      </button>
    ))}
    <button type="button" className="mobile-nav-item" data-active={!items.some((item) => item.page === page) || undefined}
      aria-haspopup="dialog" aria-controls="mobile-navigation" aria-expanded={moreOpen} onClick={onMore}>
      <MoreHorizontal size={19} aria-hidden="true" /><span>Más</span>
    </button>
  </nav>;
}
