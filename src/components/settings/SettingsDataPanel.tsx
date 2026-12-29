import { useState } from 'react';
import { useAuth } from '@/context/useAuth';
import { getLocalSnapshot } from '@/lib/storage';

export function SettingsDataPanel({ id }: { id: string }) {
  const { user } = useAuth();
  const [error, setError] = useState('');

  function downloadLocalCopy() {
    setError('');
    try {
      const snapshot = getLocalSnapshot();
      const file = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(file);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'Claudelendario-datos.json';
      document.body.append(link);
      try {
        link.click();
      } finally {
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
    } catch {
      setError('No se pudo descargar la copia de este navegador.');
    }
  }

  return <section id={id} className="settings-detail-panel" aria-label="Privacidad y datos">
    <h3>Privacidad y datos</h3>
    <p>{user
      ? 'Tus datos se guardan en este navegador y se pueden respaldar en tu cuenta. Las opciones de respaldo te permiten revisar qué copia se conservará antes de reemplazar datos.'
      : 'Tus datos se guardan en este navegador. Puedes iniciar sesión si quieres respaldarlos en tu cuenta.'}</p>
    <p>La descarga contiene los datos de Claudelendario guardados en este navegador.</p>
    <button type="button" className="ghost-button" onClick={downloadLocalCopy}>Descargar mis datos locales (JSON)</button>
    {error && <p className="auth-error" role="alert">{error}</p>}
  </section>;
}
