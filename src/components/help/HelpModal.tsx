import { X } from 'lucide-react';
import { useEffect, useId, useRef } from 'react';
import { helpContent, type HelpSectionId } from './helpContent';
import './help.css';

interface HelpModalProps {
  sectionId: HelpSectionId;
  onClose: () => void;
}

export function HelpModal({ sectionId, onClose }: HelpModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const { title, steps } = helpContent[sectionId];

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    dialog.showModal();
    return () => dialog.close();
  }, []);

  const close = () => {
    dialogRef.current?.close();
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      className="help-dialog"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <header className="help-dialog-header">
        <h2 id={titleId}>{title}</h2>
        <button type="button" className="help-dialog-close" aria-label="Cerrar ayuda" onClick={close}>
          <X size={18} aria-hidden="true" />
        </button>
      </header>
      <ol className="help-dialog-steps">
        {steps.map((step) => <li key={step}>{step}</li>)}
      </ol>
    </dialog>
  );
}
