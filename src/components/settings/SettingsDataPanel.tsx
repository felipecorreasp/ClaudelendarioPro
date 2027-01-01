import { useState } from 'react';
import { useAuth } from '@/context/useAuth';
import { AccountDataActions } from './AccountDataActions';
import { applyReviewedLocalState, getLocalSnapshot, readSyncMetadata } from '@/lib/storage';
import type { AppSnapshot } from '@/lib/storage';
import { BackupActions } from './BackupActions';
import type { BackupActionsProps } from './BackupActions';

export function SettingsDataPanel({ id, backup }: { id: string; backup: BackupActionsProps }) {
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

  return <section id={id} className="settings-detail-panel" aria-label="Privacidad y datos">
    <h3>Privacidad y datos</h3>
    <p>{user
      ? 'Tus datos se guardan en este navegador y se pueden respaldar en tu cuenta. Las opciones de respaldo te permiten revisar qué copia se conservará antes de reemplazar datos.'
      : 'Tus datos se guardan en este navegador. Puedes iniciar sesión si quieres respaldarlos en tu cuenta.'}</p>
    <BackupActions {...backup} />
    <button type="button" className="ghost-button" disabled={checking || Boolean(review)} onClick={() => void reviewPresets()}>
      {checking ? 'Revisando…' : 'Revisar datos precargados'}
    </button>
    {review && <div className="settings-detail-panel">
      <p>Se encontraron {review.count} registros idénticos a los que venían precargados. Se quitarán de este navegador. Si la sincronización automática está activa, el cambio puede reflejarse en el respaldo.</p>
      <button type="button" className="ghost-button" onClick={() => setReview(undefined)}>Cancelar</button>
      <button type="button" className="ghost-button danger-button" onClick={removePresets}>Quitar datos precargados</button>
    </div>}
    {notice && <p role="status">{notice}</p>}
    {error && <p className="auth-error" role="alert">{error}</p>}
    <AccountDataActions />
  </section>;
}
