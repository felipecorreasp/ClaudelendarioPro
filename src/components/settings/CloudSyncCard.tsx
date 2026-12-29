import { Cloud } from 'lucide-react';
import { useAuth } from '@/context/useAuth';

const syncedDate = new Intl.DateTimeFormat('es-CL', { dateStyle: 'medium', timeStyle: 'short' });

export function CloudSyncCard() {
  const { user, loading, syncInitializing, syncStatus, retrySync, requestSyncReview } = useAuth();
  const checking = loading || syncInitializing;

  return <section className="settings-card" aria-labelledby="cloud-sync-title">
    <div className="settings-card-heading">
      <div className="settings-heading-icon"><Cloud size={17} aria-hidden="true" /></div>
      <div><h3 id="cloud-sync-title">Guardado y sincronización</h3><p>Este navegador y tu cuenta</p></div>
    </div>
    <div className="settings-sync-content">
      <p>La app muestra y guarda los cambios en este navegador. Con sesión iniciada, también los envía a tu cuenta automáticamente.</p>
      <p role="status">
        {checking ? 'Comprobando el guardado…'
          : !user ? 'Solo en este navegador. Inicia sesión para guardar también en tu cuenta.'
            : syncStatus.kind === 'synced' ? <>Guardado en este navegador y en la nube. Última sincronización{' '}
              <time dateTime={syncStatus.updatedAt}>{syncedDate.format(new Date(syncStatus.updatedAt))}</time>.</>
              : syncStatus.kind === 'error' ? 'La copia de este navegador sigue disponible. La sincronización con la nube necesita revisión.'
                : 'Actualizando la copia de tu cuenta…'}
      </p>
      {syncStatus.kind === 'error' && <p className="auth-error" role="alert">{syncStatus.message}</p>}
      {user && <>
        <button type="button" className="ghost-button" disabled={checking || syncStatus.kind === 'saving'} onClick={retrySync}>
          {syncStatus.kind === 'error' ? 'Reintentar sincronización' : 'Comprobar sincronización'}
        </button>
        <p>Al cerrar sesión, primero se comprueba el respaldo y luego se retiran los datos de la cuenta de este navegador.</p>
        <details className="settings-sync-manual">
          <summary>Gestionar las copias manualmente</summary>
          <p>Estas opciones reemplazan la copia de destino. Puedes revisar las fechas antes de confirmar.</p>
          <button type="button" className="ghost-button" disabled={checking} onClick={() => requestSyncReview('cloud')}>
            Restaurar desde la nube
          </button>
          <button type="button" className="ghost-button" disabled={checking} onClick={() => requestSyncReview('local')}>
            Llevar mis datos a mi cuenta
          </button>
        </details>
      </>}
    </div>
  </section>;
}
