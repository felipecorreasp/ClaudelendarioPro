import { useId, useRef, useState } from 'react';
import type { ClipboardEvent, KeyboardEvent } from 'react';

export function GradeSheetCell({
  row, column, value, label, onSave, onPaste, readOnly, inputMode = 'decimal', title,
}: {
  row: number;
  column: number;
  value: string;
  label: string;
  onSave?: (text: string) => string | undefined;
  onPaste?: (cells: string[][]) => string | undefined;
  readOnly?: boolean;
  inputMode?: 'decimal' | 'text';
  title?: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState('');
  const cancelBlur = useRef(false);
  const errorId = useId();

  const finish = () => {
    if (cancelBlur.current) {
      cancelBlur.current = false;
      return;
    }
    if (draft === null) return;
    const issue = draft === value ? undefined : onSave?.(draft);
    setError(issue ?? '');
    if (!issue) setDraft(null);
  };

  const move = (event: KeyboardEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    if (event.key === 'Escape') {
      cancelBlur.current = true;
      setDraft(null);
      setError('');
      input.blur();
      return;
    }
    const horizontal = event.key === 'ArrowLeft' || event.key === 'ArrowRight';
    const vertical = event.key === 'ArrowUp' || event.key === 'ArrowDown' || event.key === 'Enter';
    if ((!horizontal && !vertical) || event.ctrlKey || event.metaKey || event.altKey || (horizontal && event.shiftKey)) return;
    const allSelected = input.selectionStart === 0 && input.selectionEnd === input.value.length;
    if (horizontal && !allSelected && (event.key === 'ArrowLeft' ? input.selectionStart !== 0 : input.selectionEnd !== input.value.length)) return;
    event.preventDefault();
    const direction = event.key === 'ArrowLeft' || event.key === 'ArrowUp' || (event.key === 'Enter' && event.shiftKey) ? -1 : 1;
    const table = input.closest('table');
    const candidates = Array.from(table?.querySelectorAll<HTMLInputElement>('input[data-sheet-row]') ?? [])
      .filter((cell) => cell.closest('table') === table);
    const neighbors = candidates.filter((cell) => {
      const cellRow = Number(cell.dataset.sheetRow);
      const cellCol = Number(cell.dataset.sheetColumn);
      return horizontal
        ? cellRow === row && (cellCol - column) * direction > 0
        : cellRow === row + direction && cellCol === column;
    });
    const target = direction > 0 ? neighbors[0] : neighbors[neighbors.length - 1];
    if (target) target.focus();
    else if (event.key === 'Enter') input.blur();
  };

  const paste = (event: ClipboardEvent<HTMLInputElement>) => {
    if (!onPaste || readOnly) return;
    const text = event.clipboardData.getData('text/plain').replace(/\r\n?/g, '\n').replace(/\n$/, '');
    if (!/[\t\n]/.test(text)) return;
    event.preventDefault();
    const issue = onPaste(text.split('\n').map((line) => line.split('\t')));
    setError(issue ?? '');
    if (!issue) setDraft(null);
  };

  return (
    <>
      <input className="grade-sheet-input" data-sheet-row={row} data-sheet-column={column} inputMode={inputMode}
        aria-label={label} aria-invalid={error ? true : undefined} aria-describedby={error ? errorId : undefined}
        value={draft ?? value} title={title} readOnly={readOnly} autoComplete="off"
        onFocus={(event) => event.currentTarget.select()}
        onChange={(event) => { setDraft(event.target.value); setError(''); }}
        onBlur={finish} onKeyDown={move} onPaste={paste} />
      {error && <span id={errorId} className="grade-sheet-error" role="alert">{error}</span>}
    </>
  );
}
