import type { ImportCourse } from './curriculumImport';

export type EditableCourse = Omit<ImportCourse, 'credits'> & { id: number; group: string; credits: string };

export function CurriculumEditablePreview({ rows, onChange }: { rows: EditableCourse[]; onChange: (rows: EditableCourse[]) => void }) {
  const groups = new Map<string, EditableCourse[]>();
  for (const row of rows) {
    const group = groups.get(row.group) ?? [];
    group.push(row);
    groups.set(row.group, group);
  }

  return <div className="curriculum-editable-preview" aria-label="Vista previa editable">
    {[...groups].map(([group, items]) => <fieldset key={group}>
      <legend>{group}</legend>
      <label className="curriculum-preview-semester">Período (AAAA-1 o AAAA-2)
        <input value={items[0].semester} placeholder="2025-1" required onChange={(event) => {
          const semester = event.target.value;
          onChange(rows.map((row) => row.group === group ? { ...row, semester } : row));
        }} />
      </label>
      {items.map(({ id, sigla, name, credits }) => <div className="curriculum-preview-row" key={id}>
        <strong>{sigla}</strong>
        <label>Nombre<input value={name} aria-label={`Nombre de ${sigla}`} required onChange={(event) => {
          const name = event.target.value;
          onChange(rows.map((row) => row.id === id ? { ...row, name } : row));
        }} /></label>
        <label>Créditos<input value={credits} aria-label={`Créditos de ${sigla}`} type="number" min="0" step="1" required
          onChange={(event) => {
            const credits = event.target.value;
            onChange(rows.map((row) => row.id === id ? { ...row, credits } : row));
          }} /></label>
        <button type="button" className="ghost-button" aria-label={`Quitar ${sigla} de la vista previa`}
          onClick={() => onChange(rows.filter((row) => row.id !== id))}>Quitar</button>
      </div>)}
    </fieldset>)}
    {!rows.length && <p>La vista previa está vacía. Carga un archivo o pega otras siglas.</p>}
  </div>;
}
