import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/context/useAuth';
import { downloadJson } from '@/lib/exportFiles';
import { getLocalSnapshot } from '@/lib/storage';
import './syncReviewDialog.css';

export function AccountSwitchDialog() {
  const { accountSwitch, authError, cancelAccountSwitch, continueAccountSwitch } = useAuth();
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  function downloadBackup() {
    try {
      const exportedAt = new Date().toISOString();
      downloadJson('minerva-respaldo-' + exportedAt.slice(0, 10) + '.json', { ...getLocalSnapshot(), version: 1, exportedAt });
      setMessage('Comprueba que el archivo apareció en tus descargas antes de continuar.');
    } catch {
      setMessage('No se pudo descargar el respaldo. Puedes cancelar y conservar los datos.');
    }
  }

  return <dialog ref={dialog} className="sync-conflict-dialog sync-review-dialog" aria-labelledby="account-switch-title"
    aria-describedby="account-switch-description" aria-busy={busy} onCancel={(event) => event.preventDefault()}>
    <h2 id="account-switch-title">Iniciaste sesión con otra cuenta</h2>
    <p id="account-switch-description">Si continúas, se borrará la copia local de la cuenta anterior antes de abrir la cuenta nueva. Su respaldo en la nube se conserva.</p>
    {accountSwitch?.mayHaveUnsyncedData ? <p><strong>Puede haber cambios sin sincronizar.</strong> Descarga el respaldo JSON para conservarlos.</p>
      : <p>{accountSwitch?.hasPreviousData ? 'Según el registro del navegador, la copia local estaba sincronizada.' : 'El navegador no tiene datos académicos guardados para la cuenta anterior.'}</p>}
    {message && <p role="status">{message}</p>}
    {authError && <p className="auth-error" role="alert">{authError}</p>}
    <div className="sync-conflict-actions">
      <button type="button" className="ghost-button" autoFocus disabled={busy} onClick={async () => {
        setBusy(true);
        try { await cancelAccountSwitch(); } finally { setBusy(false); }
      }}>Cancelar y conservar los datos</button>
      {accountSwitch?.hasPreviousData && <button type="button" className="ghost-button" disabled={busy} onClick={downloadBackup}>Descargar respaldo JSON</button>}
      <button type="button" className="primary-button danger-button" disabled={busy} onClick={continueAccountSwitch}>Borrar copia local y continuar</button>
    </div>
  </dialog>;
}
