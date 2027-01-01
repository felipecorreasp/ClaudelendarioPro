import { Check, ChevronRight, Cloud, Contrast, FolderOpen, Moon, Palette, ShieldCheck, Sparkles, Sun, UserRound } from 'lucide-react';
import { useId, useState } from 'react';
import { useAuth } from '@/context/useAuth';
import { HelpButton } from '@/components/help/HelpButton';
import { GoogleCalendarSettings } from '@/components/calendar/GoogleCalendarControls';
import { AppInstallationCard } from '@/components/settings/AppInstallationCard';
import { CloudSyncCard } from '@/components/settings/CloudSyncCard';
import { calendarColor, calendarColorOptions } from '@/components/settings/calendarColors';
import { SettingsDataPanel } from '@/components/settings/SettingsDataPanel';
import { BackupActions } from '@/components/settings/BackupActions';
import { MyDataPanel } from '@/components/settings/MyDataPanel';
import type { DataDestination } from '@/components/settings/MyDataPanel';
import type { CurriculumDataAction } from '@/components/curriculum/curriculumDataRequest';
import { SemesterCountdown } from '@/components/settings/SemesterCountdown';
import { paletteAccents } from '@/lib/theme';
import type { CSSProperties } from 'react';
import type { AcademicTerm } from '@/components/settings/academicTerms';
import type { CalendarEvent, UserPreferences } from '@/types';
import '@/components/settings/settingsDetails.css';

interface SettingsProps {
  preferences: UserPreferences;
  onPreferencesChange: (preferences: UserPreferences) => void;
  events: CalendarEvent[];
  onSaveTerm: (term: AcademicTerm) => void;
  onOpenDataDestination: (destination: DataDestination, action?: CurriculumDataAction) => void;
  onRestored: () => void;
  restored: boolean;
}

export function SettingsModal({ preferences, onPreferencesChange, events, onSaveTerm, onOpenDataDestination, onRestored, restored }: SettingsProps) {
  const { user, loading, authError, signInWithGoogle, signOut } = useAuth();
  const [detail, setDetail] = useState<'colors' | 'privacy' | 'data' | null>(restored ? 'data' : null);
  const colorsId = useId();
  const privacyId = useId();
  const dataId = useId();
  const setPreference = <K extends keyof UserPreferences>(key: K, value: UserPreferences[K]) => onPreferencesChange({ ...preferences, [key]: value });
  const displayName = user?.user_metadata.full_name ?? user?.user_metadata.name ?? user?.email?.split('@')[0] ?? 'Estudiante';
  const avatarUrl = user?.user_metadata.avatar_url ?? user?.user_metadata.picture;

  const backup = { preferences, events, onRestored };

  return (
    <section className="page-section settings-page">
      <div className="page-heading">
        <div><span className="eyebrow">PERSONALIZA TU ESPACIO</span><div className="view-title"><h1>Ajustes</h1><HelpButton sectionId="ajustes" /></div><p>Haz que Claudelendario se sienta como tuyo.</p></div>
        <div className="settings-data-heading-actions">
          <button className="ghost-button" type="button" aria-expanded={detail === 'data'} aria-controls={detail === 'data' ? dataId : undefined}
            onClick={() => setDetail((current) => current === 'data' ? null : 'data')}>
            <FolderOpen size={16} aria-hidden="true" /> Mis datos
          </button>
          <div className="saved-pill"><Cloud size={14} />{user ? 'Cuenta conectada' : 'Guardado localmente'}</div>
        </div>
      </div>
      {restored && <p className="backup-restored" role="status">Respaldo restaurado en este navegador.</p>}
      <div className="settings-grid">
        <div className="settings-main">
          {detail === 'data' && <MyDataPanel id={dataId} backup={backup} onNavigate={onOpenDataDestination} />}
          <div className="settings-card">
            <div className="settings-card-heading">
              <div className="settings-heading-icon"><UserRound size={17} /></div>
              <div><h3>Tu perfil</h3><p>La información que verás en tu espacio.</p></div>
            </div>
            {user ? (
              <div className="profile-form">
                {avatarUrl
                  ? <img className="large-avatar large-avatar-image" src={avatarUrl} alt="" referrerPolicy="no-referrer" />
                  : <div className="large-avatar">{displayName.charAt(0).toUpperCase()}</div>}
                <div className="profile-fields">
                  <label>Tu nombre<input value={displayName} readOnly /></label>
                  <label>Correo electrónico<div className="readonly-input">{user.email ?? 'Sin correo disponible'} <ShieldCheck size={15} /></div></label>
                </div>
              </div>
            ) : (
              <p className="auth-local-note">Estás usando el modo local. Inicia sesión para respaldar y sincronizar tus datos.</p>
            )}
            {user
              ? <button type="button" className="danger-button" onClick={() => void signOut()}>Cerrar sesión <ChevronRight size={15} /></button>
              : <button type="button" className="google-button" disabled={loading} onClick={() => void signInWithGoogle()}>
                <span className="google-g" aria-hidden="true">G</span>{loading ? 'Cargando…' : 'Iniciar sesión con Google'} <ChevronRight size={15} />
              </button>}
            {authError && <p className="auth-error" role="alert">{authError}</p>}
            <p><a className="underline" href="/privacidad.html" target="_blank" rel="noopener noreferrer">Política de privacidad</a></p>
          </div>
          <div className="settings-card">
            <div className="settings-card-heading"><div className="settings-heading-icon"><Palette size={17} /></div><div><h3>Apariencia</h3><p>Elige la atmósfera que te ayude a concentrarte.</p></div></div>
            <div className="theme-row"><div><strong>Tema</strong><small>Se adapta a tu preferencia</small></div><div className="theme-toggle"><button className={preferences.theme === 'light' ? 'theme-active' : ''} onClick={() => setPreference('theme', 'light')}><Sun size={15} />Claro</button><button className={preferences.theme === 'dark' ? 'theme-active' : ''} onClick={() => setPreference('theme', 'dark')}><Moon size={15} />Oscuro</button></div></div>
            <div className="palette-section"><strong>Paleta de color</strong><div className="palette-options"><PaletteOption name="Limpio" accent={paletteAccents.clean} selected={preferences.palette === 'clean'} onClick={() => setPreference('palette', 'clean')} /><PaletteOption name="Claudelendario Clásico" accent={paletteAccents.classic} selected={preferences.palette === 'classic'} onClick={() => setPreference('palette', 'classic')} /><PaletteOption name="Personalizado" accent={preferences.customAccent} selected={preferences.palette === 'custom'} onClick={() => setPreference('palette', 'custom')} /></div>{preferences.palette === 'custom' && <label className="color-picker-row">Color de acento<input type="color" value={preferences.customAccent} onChange={(event) => setPreference('customAccent', event.target.value)} /><code>{preferences.customAccent}</code></label>}</div>
          </div>
          <div className="settings-card celebration-card"><div className="settings-card-heading"><div className="settings-heading-icon celebration-icon"><Sparkles size={17} /></div><div><h3>Modo Celebración</h3><p>Pequeños detalles cuando alcances un logro.</p></div><button type="button" className={`toggle ${preferences.celebration ? 'toggle-on' : ''}`} role="switch" aria-label="Modo Celebración" aria-checked={preferences.celebration} onClick={() => setPreference('celebration', !preferences.celebration)}><span /></button></div></div>
        </div>
        <aside className="settings-side">
          <CloudSyncCard />
          {detail !== 'data' && detail !== 'privacy' && <div className="settings-card"><BackupActions preferences={preferences} events={events} /></div>}
          <GoogleCalendarSettings />
          <SemesterCountdown events={events} onSave={onSaveTerm} />
          <AppInstallationCard />
          <div className="settings-links">
            <button type="button" aria-expanded={detail === 'colors'} aria-controls={detail === 'colors' ? colorsId : undefined}
              onClick={() => setDetail((current) => current === 'colors' ? null : 'colors')}><Contrast size={16} /><span>Colores del calendario</span><ChevronRight size={15} /></button>
            <button type="button" aria-expanded={detail === 'privacy'} aria-controls={detail === 'privacy' ? privacyId : undefined}
              onClick={() => setDetail((current) => current === 'privacy' ? null : 'privacy')}><ShieldCheck size={16} /><span>Privacidad y datos</span><ChevronRight size={15} /></button>
          </div>
          {detail === 'colors' && <section id={colorsId} className="settings-detail-panel" aria-label="Colores del calendario">
            <h3>Colores base del calendario</h3>
            <p>Personaliza los cinco colores base de los eventos. Los colores adicionales conservan su tono.</p>
            <div className="settings-calendar-swatches">
              {calendarColorOptions.map(({ key, label, color }) => <label key={key}>{label}
                <input type="color" value={calendarColor(preferences.calendarColors, key, color)}
                  onChange={(event) => setPreference('calendarColors', { ...preferences.calendarColors, [key]: event.target.value })} />
              </label>)}
            </div>
            {preferences.calendarColors && <button type="button" className="danger-button"
              onClick={() => setPreference('calendarColors', undefined)}>Restablecer colores</button>}
          </section>}
          {detail === 'privacy' && <SettingsDataPanel id={privacyId} backup={backup} />}
        </aside>
      </div>
    </section>
  );
}

function PaletteOption({ name, accent, selected, onClick }: { name: string; accent: string; selected: boolean; onClick: () => void }) {
  return <button type="button" className={`palette-option ${selected ? 'palette-selected' : ''}`} aria-pressed={selected} onClick={onClick}>
    <div className="palette-preview" aria-hidden="true" style={{ '--preview-accent': accent } as CSSProperties}><span /><i /><b /></div>
    <span>{name}</span>{selected && <Check size={14} aria-hidden="true" />}
  </button>;
}
