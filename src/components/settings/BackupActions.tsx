import { Download, Upload, X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { useAuth } from '@/context/useAuth';
import { createAppBackup, readAppBackup } from '@/lib/appBackup';
import { downloadJson } from '@/lib/exportFiles';
import { applyReviewedLocalState, getLocalSnapshot, readSyncMetadata } from '@/lib/storage';
import type { AppSnapshot } from '@/lib/storage';
import type { CalendarEvent, UserPreferences } from '@/types';
import { localDate } from './academicTerms';

export interface BackupActionsProps {
  preferences: UserPreferences;
  events: CalendarEvent[];
  onRestored?: () => void;
}

interface Review {
  filename: string;
  backup: Awaited<ReturnType<typeof readAppBackup>>;
  before: AppSnapshot;
  ownerId: string | null;
}

export function BackupActions({ preferences, events, onRestored }: BackupActionsProps) {
  const { user } = useAuth();
  const fileInput = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const [review, setReview] = useState<Review>();
  const [error, setError] = useState('');

  function download() {
    setError('');
    try {
      const now = new Date();
      const rawName: unknown = user?.user_metadata.full_name ?? user?.user_metadata.name;
      const rawAvatar: unknown = user?.user_metadata.avatar_url ?? user?.user_metadata.picture;
      const profile = {
        name: typeof rawName === 'string' ? rawName : user?.email?.split('@')[0] ?? 'Estudiante',
        email: user?.email ?? null, avatarUrl: typeof rawAvatar === 'string' ? rawAvatar : null,
      };
      downloadJson('claudelendario-respaldo-' + localDate(now) + '.json', createAppBackup(profile, preferences, events, now));
    } catch {
      setError('No se pudo descargar el respaldo de este navegador.');
    }
  }

  async function inspect(file: File) {
    setError('');
    setLoading(true);
    try {
      const backup = await readAppBackup(file);
      setReview({ filename: file.name, backup, before: getLocalSnapshot(), ownerId: readSyncMetadata().ownerId });
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : 'No se pudo leer el respaldo.');
    } finally {
      setLoading(false);
    }
  }

  function restore() {
    if (!review || !onRestored) return;
    try {
      if (!applyReviewedLocalState(review.before, review.backup.state, review.ownerId)) {
        setError('Los datos cambiaron durante la revisión. Vuelve a abrir el archivo antes de restaurar.');
        setReview(undefined);
        return;
      }
      onRestored();
    } catch {
      setError('No se pudo guardar el respaldo. Revisa el espacio disponible en este navegador.');
      setReview(undefined);
    }
  }

  return <>
    <div className="backup-actions">
      <button type="button" className="ghost-button" data-tutorial="backup-download" onClick={download}>
        <Download size={15} aria-hidden="true" /> Descargar respaldo completo (.json)
      </button>
      {onRestored && <>
        <button className="ghost-button" type="button" data-tutorial="backup-restore" disabled={loading} onClick={() => fileInput.current?.click()}>
          <Upload size={15} aria-hidden="true" /> {loading ? 'Revisando archivo…' : 'Restaurar desde archivo'}
        </button>
        <input hidden ref={fileInput} type="file" accept=".json,application/json" aria-label="Archivo de respaldo JSON"
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = '';
            if (file) void inspect(file);
          }} />
      </>}
    </div>
    {error && <p className="auth-error" role="alert">{error}</p>}
    {review && <BackupPreview review={review} signedIn={Boolean(user)} onCancel={() => setReview(undefined)} onConfirm={restore} />}
  </>;
}

const backupDate = new Intl.DateTimeFormat('es-CL', { dateStyle: 'medium', timeStyle: 'short' });

function BackupPreview({ review, signedIn, onCancel, onConfirm }: {
  review: Review;
  signedIn: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  const { date, summary } = review.backup;
  const counts = [
    ['Ramos en la malla', summary.courses], ['Eventos', summary.events], ['Tareas', summary.tasks],
    ['Notas registradas', summary.notes], ['Configuraciones guardadas', summary.settings], ['Secciones con datos', summary.sections],
  ] as const;
  return <dialog className="backup-preview" ref={dialog} aria-labelledby={id + '-title'} aria-describedby={id + '-warning'}
    onCancel={(event) => { event.preventDefault(); onCancel(); }}>
    <header>
      <h3 id={id + '-title'}>Revisar respaldo</h3>
      <button className="icon-button" type="button" aria-label="Cerrar vista previa" onClick={onCancel}><X size={18} /></button>
    </header>
    <p className="backup-filename"><strong>{review.filename}</strong><br />{date ? backupDate.format(new Date(date)) : 'Sin fecha registrada'}</p>
    <dl>{counts.map(([label, count]) => <div key={label}><dt>{label}</dt><dd>{count}</dd></div>)}</dl>
    <p id={id + '-warning'}>
      <strong>El respaldo reemplazará todos los datos actuales de Claudelendario en este navegador.</strong> Se eliminarán los datos actuales de las secciones que el archivo no incluya.
      {signedIn && ' Mantendrás tu sesión. Si la sincronización está activa, la copia restaurada puede reemplazar también el respaldo de tu cuenta.'}
    </p>
    <footer className="backup-actions">
      <button className="ghost-button" type="button" autoFocus onClick={onCancel}>Cancelar</button>
      <button className="danger-button" type="button" onClick={onConfirm}>Reemplazar datos y restaurar</button>
    </footer>
  </dialog>;
}
