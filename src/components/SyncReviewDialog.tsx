import { useEffect, useId, useRef, useState } from 'react';
import { useAuth } from '@/context/useAuth';
import type { SyncChoice } from '@/context/syncDecision';
import type { SyncReview } from '@/context/useCloudSync';
import './syncReviewDialog.css';

const dateFormat = new Intl.DateTimeFormat('es-CL', { dateStyle: 'medium', timeStyle: 'short' });
const displayDate = (value: string | null) => value && Number.isFinite(Date.parse(value)) ? dateFormat.format(new Date(value)) : 'Sin fecha registrada';

const directions = {
  cloud: {
    action: 'Cargar datos de respaldo',
    description: 'Se conservará el respaldo de tu cuenta. Los datos actuales de este navegador se reemplazarán por la copia de la nube.',
    confirm: 'Reemplazar datos de este navegador',
  },
  local: {
    action: 'Sincronizar con la nube',
    description: 'Se conservarán los datos de este navegador. La copia local reemplazará el respaldo de tu cuenta, que usan tus otros dispositivos.',
    confirm: 'Reemplazar respaldo de la nube',
  },
};

export function SyncReviewDialog({ review }: { review: SyncReview }) {
  const { resolvingSync, syncStatus, cancelSyncReview, resolveSyncReview } = useAuth();
  const [choice, setChoice] = useState<SyncChoice | undefined>(review.preferred);
  const dialog = useRef<HTMLDialogElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const title = useId();
  const description = useId();
  const manual = review.kind === 'manual';
  const selected = choice && directions[choice];
  const hasCloud = review.cloudUpdatedAt !== null;
  const describeOperation = choice === 'cloud' && !hasCloud ? 'Tu cuenta aún no tiene un respaldo que se pueda cargar.'
    : choice === 'local' && !hasCloud ? 'Se creará un respaldo de los datos de este navegador en tu cuenta.'
      : selected && selected.description;

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  useEffect(() => { if (choice) back.current?.focus(); }, [choice]);

  return <dialog ref={dialog} className="sync-conflict-dialog sync-review-dialog" aria-labelledby={title}
    aria-describedby={description} aria-busy={resolvingSync}
    onCancel={(event) => {
      event.preventDefault();
      if (resolvingSync) return;
      if (choice && !manual) setChoice(undefined);
      else if (manual) cancelSyncReview();
    }}>
    <h2 id={title}>{selected ? selected.action : 'Elige qué copia conservar'}</h2>
    <p id={description}>{selected ? describeOperation
      : 'Los datos de este navegador y los de tu cuenta son distintos. Revisa las opciones para decidir qué copia conservar.'}</p>
    <dl className="sync-review-versions">
      <div><dt>Este navegador</dt><dd>{displayDate(review.localUpdatedAt)}</dd></div>
      <div><dt>Nube</dt><dd>{review.cloudUpdatedAt ? displayDate(review.cloudUpdatedAt) : 'Sin respaldo'}</dd></div>
    </dl>
    {selected && hasCloud && <p>La operación reemplaza la copia de destino completa.</p>}
    {syncStatus.kind === 'error' && <p className="auth-error" role="alert">{syncStatus.message}</p>}
    {resolvingSync && <p role="status">Aplicando el cambio…</p>}
    <div className="sync-conflict-actions">
      {choice ? <>
        <button ref={back} type="button" className="ghost-button" disabled={resolvingSync}
          onClick={() => manual ? cancelSyncReview() : setChoice(undefined)}>{manual ? 'Cancelar' : 'Volver'}</button>
        <button type="button" className="primary-button" disabled={resolvingSync || (choice === 'cloud' && !hasCloud)}
          onClick={() => void resolveSyncReview(choice)}>{choice === 'local' && !hasCloud ? 'Crear respaldo en la nube' : directions[choice].confirm}</button>
      </> : <>
        {manual && <button type="button" className="ghost-button" onClick={cancelSyncReview}>Cancelar</button>}
        <button type="button" className="ghost-button" onClick={() => setChoice('local')}>Revisar envío a la nube</button>
        <button type="button" className="ghost-button" disabled={!review.cloudUpdatedAt} onClick={() => setChoice('cloud')}>Revisar carga del respaldo</button>
      </>}
    </div>
  </dialog>;
}
