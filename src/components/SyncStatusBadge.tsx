import { CircleAlert, Cloud, CloudOff, LoaderCircle } from 'lucide-react';
import { useAuth } from '@/context/useAuth';

const clock = new Intl.DateTimeFormat('es-CL', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

export function SyncStatusBadge() {
  const { syncStatus, retrySync } = useAuth();
  if (syncStatus.kind === 'error') {
    return <details className="sync-status-details">
      <summary className="sync-status-badge" title={syncStatus.message}>
        <CircleAlert size={13} aria-hidden="true" /> Error al sincronizar
      </summary>
      <div className="sync-status-popover">
        <p>{syncStatus.message}</p>
        <button type="button" className="ghost-button" onClick={retrySync}>Reintentar</button>
      </div>
    </details>;
  }
  const synced = syncStatus.kind === 'synced';
  const saving = syncStatus.kind === 'saving';
  const label = synced ? 'Sincronizado en la nube' : saving ? 'Guardando...' : 'Solo local';
  const Icon = synced ? Cloud : saving ? LoaderCircle : CloudOff;
  return <span className="sync-status-badge" role="status" data-status={syncStatus.kind}>
    <Icon size={13} aria-hidden="true" />
    <span>{label}{synced && <time dateTime={syncStatus.updatedAt}> · {clock.format(new Date(syncStatus.updatedAt))}</time>}</span>
  </span>;
}
