import { ArrowRight, Cloud, GraduationCap, School } from 'lucide-react';
import { useState } from 'react';
import type { AcademicMode } from '@/types';
import './welcome.css';

const choices = [
  { mode: 'school', label: 'Escolar', description: 'Notas, horario escolar y PAES', icon: School },
  { mode: 'university', label: 'Universitario', description: 'Ramos, malla curricular y horarios', icon: GraduationCap },
] as const;

export function WelcomeScreen({ onFinish }: { onFinish: (mode: AcademicMode, takeFirstStep: boolean) => void }) {
  const [mode, setMode] = useState<AcademicMode | null>(null);
  return <main className="welcome-screen">
    <section className="welcome-card" aria-labelledby="welcome-title">
      <div className="welcome-mark" aria-hidden="true"><GraduationCap size={31} /></div>
      <h1 id="welcome-title">Te damos la bienvenida a ClaudelendarioPro</h1>
      <fieldset className="welcome-choices">
        <legend>¿Cuál es tu modo académico?</legend>
        {choices.map(({ mode: value, label, description, icon: Icon }) => <label key={value}>
          <input type="radio" name="welcome-mode" value={value} checked={mode === value} onChange={() => setMode(value)} />
          <Icon size={20} aria-hidden="true" />
          <span><strong>{label}</strong><small>{description}</small></span>
        </label>)}
      </fieldset>
      <div className="welcome-storage">
        <Cloud size={19} aria-hidden="true" />
        <p><strong>Tus cambios se guardan automáticamente en este navegador.</strong> Si inicias sesión con Google y activas la sincronización, también puedes tener una copia en la nube.</p>
      </div>
      {mode && <p className="welcome-first-step">
        {mode === 'school' ? 'Puedes partir agregando una actividad a tu calendario.' : 'Puedes partir importando los ramos de tu malla curricular.'}
      </p>}
      <div className="welcome-actions">
        <button type="button" className="ghost-button" disabled={!mode} onClick={() => { if (mode) onFinish(mode, false); }}>Omitir por ahora</button>
        <button type="button" className="primary-button" disabled={!mode} onClick={() => { if (mode) onFinish(mode, true); }}>
          {mode === 'school' ? 'Crear mi primer evento' : mode === 'university' ? 'Importar mi malla' : 'Continuar'} <ArrowRight size={16} aria-hidden="true" />
        </button>
      </div>
    </section>
  </main>;
}
