import { useState } from 'react';
import { HelpModal } from './HelpModal';
import { helpContent, type HelpSectionId } from './helpContent';
import './help.css';

interface HelpButtonProps {
  sectionId: HelpSectionId;
}

export function HelpButton({ sectionId }: HelpButtonProps) {
  const [open, setOpen] = useState(false);
  const label = `Ayuda: ${helpContent[sectionId].title}`;

  return (
    <>
      <button
        type="button"
        className="help-button"
        aria-label={label}
        aria-haspopup="dialog"
        title={label}
        onClick={() => setOpen(true)}
      >
        <span aria-hidden="true">?</span>
      </button>
      {open && <HelpModal sectionId={sectionId} onClose={() => setOpen(false)} />}
    </>
  );
}
