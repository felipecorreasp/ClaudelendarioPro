import { useEffect, useId, useRef, useState } from 'react';
import { useAuth } from '@/context/useAuth';
import type { SyncChoice } from '@/context/syncDecision';
import type { SyncReview } from '@/context/useCloudSync';
import './syncReviewDialog.css';

const dateFormat = new Intl.DateTimeFormat('es-CL', { dateStyle: 'medium', timeStyle: 'short' });
const displayDate = (value: string | null) => value && Number.isFinite(Date.parse(value)) ? dateFormat.format(new Date(value)) : 'Sin fecha registrada';

export function SyncReviewDialog({ review }: { review: SyncReview }) {
  const { resolvingSync, syncStatus, cancelSyncReview, resolveSyncReview } = useAuth();
  const [choice, setChoice] = useState<SyncChoice | undefined>(review.preferred);
  const dialog = useRef<HTMLDialogElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const title = useId();
  const description = useId();
  const manual = review.kind === 'manual';
  const hasCloud = review.cloudUpdatedAt !== null;
  const replacingAccount = choice === 'local' && review.cloudHasData;
  const heading = choice === 'local' ? replacingAccount ? '¿Reemplazar los datos de tu cuenta?' : '¿Guardar en mi cuenta?'
    : choice === 'cloud' ? 'Usar los datos de mi cuenta' : 'Elige qué datos quieres usar';
  const describeOperation = choice === 'local'
    ? replacingAccount
      ? 'Se guardarán en tu cuenta los datos de este dispositivo. Esto reemplazará por completo los datos que ya tienes en la cuenta.'
      : 'Tu cuenta está vacía. Se guardarán allí los datos de este dispositivo.'
    : choice === 'cloud'
      ? hasCloud
        ? 'Se reemplazarán los datos de este navegador por los datos de tu cuenta.'
        : 'Tu cuenta aún no tiene una copia que se pueda restaurar.'
      : 'Encontramos datos distintos en tu cuenta y en este dispositivo. Elige qué copia conservar para seguir sincronizando.';
  const confirmLabel = choice === 'cloud' ? 'Reemplazar datos de este navegador'
    : replacingAccount ? 'Reemplazar datos de la cuenta' : 'Guardar en mi cuenta';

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
    <h2 id={title}>{heading}</h2>
    <div id={description}>
      <p>{describeOperation}</p>
      {replacingAccount && <p>Cualquier dato que solo esté en tu cuenta quedará fuera de la nueva copia. El cambio aparecerá en tus otros dispositivos cuando vuelvan a sincronizar.</p>}
    </div>
    <dl className="sync-review-versions">
      <div><dt>Este dispositivo</dt><dd>{displayDate(review.localUpdatedAt)}</dd></div>
      <div><dt>Mi cuenta</dt><dd>{review.cloudHasData ? displayDate(review.cloudUpdatedAt) : 'Sin datos'}</dd></div>
    </dl>
    {syncStatus.kind === 'error' && <p className="auth-error" role="alert">{syncStatus.message}</p>}
    {resolvingSync && <p role="status">Aplicando el cambio…</p>}
    <div className="sync-conflict-actions">
      {choice ? <>
        <button ref={back} type="button" className="ghost-button" disabled={resolvingSync}
          onClick={() => manual ? cancelSyncReview() : setChoice(undefined)}>Cancelar</button>
        <button type="button" className={choice === 'cloud' || replacingAccount ? 'primary-button danger-button' : 'primary-button'}
          disabled={resolvingSync || (choice === 'cloud' && !hasCloud)}
          onClick={() => void resolveSyncReview(choice)}>{confirmLabel}</button>
      </> : <>
        {manual && <button type="button" className="ghost-button" onClick={cancelSyncReview}>Cancelar</button>}
        <button type="button" className="ghost-button" onClick={() => setChoice('local')}>Llevar mis datos a mi cuenta</button>
        <button type="button" className="ghost-button" disabled={!hasCloud} onClick={() => setChoice('cloud')}>Usar los datos de mi cuenta</button>
      </>}
    </div>
  </dialog>;
}
