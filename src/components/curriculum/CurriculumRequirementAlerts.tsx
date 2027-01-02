import { TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import type { AcademicProfile, reviewCurriculumRequirements } from '@/lib/curriculumRules';

interface Props {
  id: string;
  status: 'loading' | 'ready' | 'error';
  alerts: ReturnType<typeof reviewCurriculumRequirements>;
  profile: AcademicProfile;
  onSaveProfile: (profile: AcademicProfile) => void;
  onRetry: () => void;
}

export function CurriculumRequirementAlerts({ id, status, alerts, profile, onSaveProfile, onRetry }: Props) {
  const [profileMessage, setProfileMessage] = useState('');
  return <section id={id} className="curriculum-requirement-alerts" aria-label="Alertas del plan">
    <h3><TriangleAlert size={17} aria-hidden="true" /> Revisa el orden de requisitos</h3>
    {status === 'loading' && <p role="status">Cargando requisitos UC…</p>}
    {status === 'error' && <p role="status">No se pudo cargar el catálogo de requisitos. <button type="button" className="ghost-button" onClick={onRetry}>Reintentar</button></p>}
    {status === 'ready' && (alerts.length ? <ul className="curriculum-requirement-list">
      {alerts.map(({ id: courseId, sigla, detail }) => <li key={courseId}><strong>{sigla}</strong><p>{detail}</p></li>)}
    </ul> : <p role="status">No se encontraron requisitos incumplidos en los ramos con reglas disponibles.</p>)}
    <details className="curriculum-requirement-profile">
      <summary>Perfil académico para restricciones</summary>
      <p>Completa los campos que conozcas tal como aparecen en el catálogo UC. Si un dato está vacío, la restricción correspondiente queda sin verificar.</p>
      <form onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        try {
          onSaveProfile({ Carrera: String(data.get('Carrera') ?? '').trim(), Programa: String(data.get('Programa') ?? '').trim() });
          setProfileMessage('Perfil actualizado.');
        } catch {
          setProfileMessage('No se pudo guardar el perfil en este navegador.');
        }
      }}>
        <label>Carrera<input className="table-select" name="Carrera" defaultValue={profile.Carrera ?? ''} /></label>
        <label>Programa<input className="table-select" name="Programa" defaultValue={profile.Programa ?? ''} /></label>
        <button type="submit" className="ghost-button">Guardar perfil</button>
      </form>
      {profileMessage && <p role="status">{profileMessage}</p>}
    </details>
  </section>;
}
