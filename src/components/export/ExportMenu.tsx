import { ChevronDown, Download } from 'lucide-react';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import './exportMenu.css';

interface ExportOption {
  label: string;
  download: (source: HTMLElement) => void | Promise<void>;
}

export function ExportMenu({ label = 'Exportar', options, children, initiallyOpen = false }: {
  label?: string;
  options: ExportOption[];
  children?: ReactNode;
  initiallyOpen?: boolean;
}) {
  const [open, setOpen] = useState(initiallyOpen);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const root = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const panelId = useId();

  useLayoutEffect(() => {
    const anchor = root.current;
    const popup = panel.current;
    if (!open || !anchor || !popup) return;
    function positionMenu() {
      if (!anchor || !popup) return;
      const rect = anchor.getBoundingClientRect();
      const right = document.documentElement.clientWidth - 8;
      const x = Math.max(8, Math.min(rect.left, right - popup.offsetWidth));
      const roomBelow = window.innerHeight - rect.bottom - 14;
      const roomAbove = rect.top - 14;
      const above = popup.scrollHeight > roomBelow && roomAbove > roomBelow;
      popup.dataset.above = String(above);
      popup.style.setProperty('--export-shift', `${x - rect.left}px`);
      popup.style.maxHeight = `${Math.max(60, above ? roomAbove : roomBelow)}px`;
    }
    positionMenu();
    window.addEventListener('resize', positionMenu);
    window.addEventListener('scroll', positionMenu, true);
    return () => {
      window.removeEventListener('resize', positionMenu);
      window.removeEventListener('scroll', positionMenu, true);
    };
  }, [open, error]);

  useEffect(() => {
    if (!open) return;
    function closeOutside(event: PointerEvent) {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [open]);

  async function run(option: ExportOption) {
    if (!root.current || busy) return;
    setBusy(true);
    setError('');
    try {
      await option.download(root.current);
      setOpen(false);
      toggle.current?.focus();
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : 'No se pudo preparar la descarga.');
    } finally {
      setBusy(false);
    }
  }

  return <div ref={root} className="export-menu" onKeyDown={(event) => {
    if (event.key !== 'Escape' || !open) return;
    event.preventDefault();
    setOpen(false);
    toggle.current?.focus();
  }}>
    <button ref={toggle} className="ghost-button export-menu-toggle" type="button" aria-expanded={open} aria-controls={panelId}
      onClick={() => { setError(''); setOpen(!open); }}>
      <Download size={15} aria-hidden="true" /> {busy ? 'Preparando…' : label} <ChevronDown size={14} aria-hidden="true" />
    </button>
    <div ref={panel} hidden={!open} id={panelId} className="export-menu-options" role="group" aria-label={label} aria-busy={busy}>
      {children}
      {options.map((option) => <button key={option.label} type="button" disabled={busy}
        onClick={() => void run(option)}>{option.label}</button>)}
      {error && <p role="alert">{error}</p>}
    </div>
  </div>;
}
