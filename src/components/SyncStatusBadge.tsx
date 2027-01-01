import { CircleAlert, Cloud, CloudOff, LoaderCircle } from 'lucide-react';
import { useAuth } from '@/context/useAuth';

const clock = new Intl.DateTimeFormat('es-CL', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

export function SyncStatusBadge() {
  const { syncStatus, syncInitializing, syncReview, retrySync } = useAuth();
  if (syncReview) {
    return <span className="sync-status-badge" role="status" title="La sincronización espera que revises las copias.">
      <CircleAlert size={13} aria-hidden="true" />
      <span className="sync-status-label">Revisión de copias</span>
      <span className="sync-status-short" aria-hidden="true">Revisar</span>
    </span>;
  }
  if (syncStatus.kind === 'error') {
    return <details className="sync-status-details">
      <summary className="sync-status-badge" title={syncStatus.message}>
        <CircleAlert size={13} aria-hidden="true" />
        <span className="sync-status-label">Error al sincronizar</span>
        <span className="sync-status-short" aria-hidden="true">Error</span>
      </summary>
      <div className="sync-status-popover">
        <p>La copia de este navegador sigue disponible.</p>
        <p>{syncStatus.message}</p>
        <button type="button" className="ghost-button" onClick={retrySync}>Reintentar</button>
      </div>
    </details>;
  }
  const synced = syncStatus.kind === 'synced';
  const saving = syncStatus.kind === 'saving';
  const label = synced ? 'Local y nube al día' : syncInitializing ? 'Comprobando la nube…' : saving ? 'Sincronizando…' : 'Solo en este navegador';
  const shortLabel = synced ? 'Al día' : syncInitializing || saving ? 'En curso' : 'Local';
  const description = synced ? 'Este navegador y tu cuenta tienen la misma copia.'
    : saving ? 'La app está comprobando o actualizando la copia de tu cuenta.' : 'Tu cuenta no recibe los cambios de este navegador en modo local.';
  const Icon = synced ? Cloud : saving ? LoaderCircle : CloudOff;
  return <span className="sync-status-badge" role="status" data-status={syncStatus.kind} title={description}>
    <Icon size={13} aria-hidden="true" />
    <span className="sync-status-label">{label}{synced && <time dateTime={syncStatus.updatedAt}> · {clock.format(new Date(syncStatus.updatedAt))}</time>}</span>
    <span className="sync-status-short" aria-hidden="true">{shortLabel}</span>
  </span>;
}
