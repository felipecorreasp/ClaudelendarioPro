import { BookOpen, CalendarDays, ChevronLeft, ChevronRight, GraduationCap, Settings2 } from 'lucide-react';
import type { AcademicMode, Page } from '@/types';

interface SidebarProps {
  collapsed: boolean;
  page: Page;
  academicMode: AcademicMode;
  onToggle: () => void;
  onPageChange: (page: Page) => void;
  onAcademicModeChange: (mode: AcademicMode) => void;
}

export function Sidebar({ collapsed, page, academicMode, onToggle, onPageChange, onAcademicModeChange }: SidebarProps) {
  const isAcademic = page === 'academic';

  return (
    <aside className={`sidebar ${collapsed ? 'sidebar-collapsed' : ''}`}>
      <div className="sidebar-brand">
        <div className="brand-mark"><GraduationCap size={19} strokeWidth={2.3} /></div>
        {!collapsed && <div><p className="brand-name">Claudelendario</p><span className="brand-caption">tu espacio de estudio</span></div>}
      </div>

      <div className="sidebar-nav">
        <button className={`nav-item ${page === 'calendar' ? 'nav-item-active' : ''}`} onClick={() => onPageChange('calendar')} title="Calendario">
          <CalendarDays size={18} /><span>Calendario</span>
        </button>
        <button className={`nav-item ${isAcademic ? 'nav-item-active' : ''}`} onClick={() => onPageChange('academic')} title="Académico">
          <BookOpen size={18} /><span>Académico</span>
        </button>
        {isAcademic && !collapsed && (
          <div className="academic-subnav">
            <button className={academicMode === 'school' ? 'subnav-active' : ''} onClick={() => onAcademicModeChange('school')}><span className="subnav-dot dot-school" />Escolar</button>
            <button className={academicMode === 'university' ? 'subnav-active' : ''} onClick={() => onAcademicModeChange('university')}><span className="subnav-dot dot-uni" />Universitario</button>
          </div>
        )}
      </div>

      <div className="sidebar-bottom">
        <button className={`nav-item ${page === 'settings' ? 'nav-item-active' : ''}`} onClick={() => onPageChange('settings')} title="Ajustes">
          <Settings2 size={18} /><span>Ajustes</span>
        </button>
        {!collapsed && <div className="profile-chip"><div className="avatar">F</div><div><strong>Felipe Correa</strong><span>Sesión local</span></div></div>}
      </div>
      <button className="collapse-button" onClick={onToggle} title={collapsed ? 'Expandir barra' : 'Colapsar barra'}>{collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}</button>
    </aside>
  );
}
