import { BookOpen, CalendarDays, ChartNoAxesColumnIncreasing, ChevronLeft, ChevronRight, Clock3, GraduationCap, LayoutGrid, LogOut, Settings2, Target, Users } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useAuth } from '@/context/useAuth';
import type { AcademicMode, Page } from '@/types';

interface SidebarProps {
  collapsed: boolean;
  page: Page;
  academicMode: AcademicMode;
  onToggle: () => void;
  onPageChange: (page: Page) => void;
}

type SidebarItem = { page: Page; label: string; icon: LucideIcon };

const academicItems: Record<AcademicMode, SidebarItem[]> = {
  school: [
    { page: 'school-grades', label: 'Notas Escolares', icon: BookOpen },
    { page: 'paes', label: 'Simulador PAES', icon: Target },
  ],
  university: [
    { page: 'university-grades', label: 'Notas Universitarias', icon: BookOpen },
    { page: 'curriculum', label: 'Malla Curricular', icon: LayoutGrid },
    { page: 'schedule', label: 'Horarios', icon: Clock3 },
  ],
};

const sharedItems: SidebarItem[] = [
  { page: 'progress', label: 'Progreso', icon: ChartNoAxesColumnIncreasing },
  { page: 'friends', label: 'Amigos', icon: Users },
];

export function Sidebar({ collapsed, page, academicMode, onToggle, onPageChange }: SidebarProps) {
  const { user, authError, signInWithGoogle, signOut } = useAuth();
  const displayName = user?.user_metadata.full_name ?? user?.user_metadata.name ?? user?.email?.split('@')[0] ?? 'Estudiante';
  const avatarUrl = user?.user_metadata.avatar_url ?? user?.user_metadata.picture;
  const renderItem = ({ page: destination, label, icon: Icon }: SidebarItem) => {
    const active = page === destination || (page === 'school-schedule' && destination === 'school-grades');
    return (
      <button key={destination} type="button" className={`nav-item ${active ? 'nav-item-active' : ''}`}
        aria-label={label} aria-current={active ? 'page' : undefined} title={label} onClick={() => onPageChange(destination)}>
        <Icon size={18} aria-hidden="true" /><span>{label}</span>
      </button>
    );
  };

  return (
    <aside className={`sidebar ${collapsed ? 'sidebar-collapsed' : ''}`}>
      <div className="sidebar-brand">
        <div className="brand-mark"><GraduationCap size={19} strokeWidth={2.3} /></div>
        {!collapsed && <div><p className="brand-name">Claudelendario</p><span className="brand-caption">tu espacio de estudio</span></div>}
      </div>

      <nav className="sidebar-nav" aria-label="Navegación principal">
        {renderItem({ page: 'calendar', label: 'Calendario', icon: CalendarDays })}
        <div className="sidebar-academic-group" role="group" aria-label="Académico">
          {!collapsed && <span className="sidebar-academic-label">Académico</span>}
          {academicItems[academicMode].map(renderItem)}
        </div>
        {sharedItems.map(renderItem)}
      </nav>

      <div className="sidebar-bottom">
        {renderItem({ page: 'settings', label: 'Ajustes', icon: Settings2 })}
        {!collapsed && (
          <div className="profile-chip">
            {user ? (
              <>
                {avatarUrl ? <img className="avatar profile-avatar-image" src={avatarUrl} alt="" referrerPolicy="no-referrer" /> : <div className="avatar">{displayName.charAt(0).toUpperCase()}</div>}
                <div className="profile-details"><strong title={displayName}>{displayName}</strong><span title={user.email ?? ''}>{user.email ?? 'Cuenta conectada'}</span></div>
                <button className="profile-signout" aria-label="Cerrar sesión" title="Cerrar sesión" onClick={() => void signOut()}><LogOut size={15} /></button>
              </>
            ) : (
              <button className="profile-signin" onClick={() => void signInWithGoogle()}><span className="google-g" aria-hidden="true">G</span>Iniciar sesión con Google</button>
            )}
            {authError && <span className="profile-auth-error" role="alert">{authError}</span>}
          </div>
        )}
      </div>
      <button className="collapse-button" onClick={onToggle} title={collapsed ? 'Expandir barra' : 'Colapsar barra'}>{collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}</button>
    </aside>
  );
}
