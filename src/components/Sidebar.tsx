import { BookOpen, CalendarDays, ChartNoAxesColumnIncreasing, Clock3, LayoutGrid, LogOut, Settings2, Target, Users, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useAuth } from '@/context/useAuth';
import type { AcademicMode, Page } from '@/types';

interface SidebarProps {
  collapsed?: boolean;
  page: Page;
  academicMode: AcademicMode;
  onClose?: () => void;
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

export function Sidebar({ collapsed = false, page, academicMode, onClose, onPageChange }: SidebarProps) {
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
    <aside id={onClose ? undefined : 'desktop-sidebar'} className={`sidebar ${onClose ? 'sidebar-mobile' : 'sidebar-desktop'} ${collapsed ? 'sidebar-collapsed' : ''}`}>
      <div className="sidebar-brand">
        <div className="brand-mark">
          <img className="brand-mark-light" src="/icons/minerva-blue.png" width={30} height={30} alt="" />
          <img className="brand-mark-dark" src="/icons/app-192.png" width={30} height={30} alt="" />
        </div>
        {!collapsed && <div><p className="brand-name">Minerva</p><span className="brand-caption">tu espacio de estudio</span></div>}
        {onClose && <button type="button" className="icon-button sidebar-close-button" aria-label="Cerrar menú de navegación" onClick={onClose}>
          <X size={20} aria-hidden="true" />
        </button>}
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
              <div><button className="profile-signin" onClick={() => void signInWithGoogle()}><span className="google-g" aria-hidden="true">G</span>Iniciar sesión con Google</button>
                <a className="underline" href="/privacidad.html" target="_blank" rel="noopener noreferrer">Política de privacidad</a></div>
            )}
            {authError && <span className="profile-auth-error" role="alert">{authError}</span>}
          </div>
        )}
      </div>
    </aside>
  );
}
