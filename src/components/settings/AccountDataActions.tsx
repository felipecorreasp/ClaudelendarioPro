import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/context/useAuth';
import '@/components/syncReviewDialog.css';

export function AccountDataActions() {
  const { user, clearDeviceData, deleteAccount, signInWithGoogle, authError } = useAuth();
  const [action, setAction] = useState<'device' | 'account' | null>(null);
  const [confirmation, setConfirmation] = useState('');
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const modal = useRef<HTMLDialogElement>(null);
  const account = action === 'account';

  useEffect(() => {
    const dialog = modal.current;
    if (action) dialog?.showModal();
    return () => dialog?.close();
  }, [action]);

  function open(next: 'device' | 'account') {
    setError('');
    setConfirmation('');
    setAction(next);
  }

  return <>
    <div className="sync-conflict-actions">
      <button type="button" className="ghost-button danger-button" onClick={() => open('device')}>Borrar datos locales</button>
      {user && <button type="button" className="ghost-button danger-button" onClick={() => open('account')}>Eliminar cuenta</button>}
    </div>
    {action && <dialog ref={modal} className="sync-conflict-dialog sync-review-dialog" aria-labelledby="delete-data-title"
      aria-describedby="delete-data-description" aria-busy={working} onCancel={(event) => { event.preventDefault(); if (!working) setAction(null); }}>
      <h2 id="delete-data-title">{account ? 'Eliminar cuenta de Minerva' : 'Borrar datos de este navegador'}</h2>
      <div id="delete-data-description">
        {account ? <>
          <p>Se eliminarán tu cuenta de Minerva, el respaldo académico en la nube, tu perfil, tus amistades y tus preferencias de privacidad. También se borrará la copia de este navegador. La acción es irreversible.</p>
          <p>Tu cuenta de Google y los eventos en Google Calendar se conservan. Otras copias locales y archivos descargados deben borrarse desde sus dispositivos.</p>
          <label>Escribe <strong>ELIMINAR</strong> para confirmar <input value={confirmation} onChange={(event) => setConfirmation(event.target.value.trim().toUpperCase())} autoComplete="off" disabled={working} /></label>
        </> : <>
          <p>Se borrarán las notas, las preferencias y los demás datos guardados en este navegador. Los cambios pendientes de respaldo se perderán.</p>
          <p>Tu respaldo en la nube se conserva. Si tienes sesión abierta, se cerrará en este navegador para mantener la copia local vacía.</p>
        </>}
      </div>
      {error && <p role="alert" className="auth-error">{error}</p>}
      {error && account && <button type="button" className="ghost-button" disabled={working} onClick={() => void signInWithGoogle()}>Volver a iniciar sesión con Google</button>}
      {account && authError && <p role="alert" className="auth-error">{authError}</p>}
      <div className="sync-conflict-actions">
        <button type="button" className="ghost-button" autoFocus disabled={working} onClick={() => setAction(null)}>Cancelar</button>
        <button type="button" className="primary-button danger-button" disabled={working || (account && confirmation !== 'ELIMINAR')}
          onClick={async () => {
            setWorking(true);
            setError('');
            const message = await (account ? deleteAccount() : clearDeviceData());
            if (message) setError(message);
            setWorking(false);
          }}>{working ? 'Procesando…' : account ? 'Eliminar cuenta definitivamente' : 'Borrar datos locales'}</button>
      </div>
    </dialog>}
  </>;
}
