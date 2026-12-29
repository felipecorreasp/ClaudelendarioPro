import { useState } from 'react';
import { useAuth } from '@/context/useAuth';
import { applyReviewedLocalState, getLocalSnapshot, readSyncMetadata } from '@/lib/storage';
import type { AppSnapshot } from '@/lib/storage';

export function SettingsDataPanel({ id }: { id: string }) {
  const { user } = useAuth();
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [checking, setChecking] = useState(false);
  const [review, setReview] = useState<{ before: AppSnapshot; state: AppSnapshot['state']; count: number; owner: string | null }>();

  async function reviewPresets() {
    setChecking(true);
    setError('');
    setNotice('');
    try {
      const before = getLocalSnapshot();
      const owner = readSyncMetadata().ownerId;
      const { planLegacyPresetCleanup } = await import('@/lib/legacyPresets');
      const { count, state } = await planLegacyPresetCleanup(before.state);
      if (count) setReview({ before, state, count, owner });
      else setNotice('No se encontraron copias exactas de los datos precargados.');
    } catch {
      setError('No se pudo revisar esta copia.');
    } finally {
      setChecking(false);
    }
  }

  function removePresets() {
    if (!review) return;
    setError('');
    try {
      if (!applyReviewedLocalState(review.before, review.state, review.owner)) {
        setError('Los datos cambiaron desde la revisión. Revísalos nuevamente.');
      } else {
        setNotice('Se quitaron los datos precargados identificados.');
      }
    } catch {
      setError('No se pudo guardar la limpieza.');
    } finally {
      setReview(undefined);
    }
  }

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
    <button type="button" className="ghost-button" disabled={checking || Boolean(review)} onClick={() => void reviewPresets()}>
      {checking ? 'Revisando…' : 'Revisar datos precargados'}
    </button>
    {review && <div className="settings-detail-panel">
      <p>Se encontraron {review.count} registros idénticos a los que venían precargados. Se quitarán de este navegador. Si la sincronización automática está activa, el cambio puede reflejarse en el respaldo.</p>
      <button type="button" className="ghost-button" onClick={() => setReview(undefined)}>Cancelar</button>
      <button type="button" className="ghost-button" onClick={removePresets}>Quitar datos precargados</button>
    </div>}
    {notice && <p role="status">{notice}</p>}
    {error && <p className="auth-error" role="alert">{error}</p>}
  </section>;
}
