import { useEffect, useId, useRef, useState } from 'react';
import { Plus, X } from 'lucide-react';
import type { CurriculumCategory, CurriculumCourse } from '@/types';
import { categoryNameKey, createCategory, uncategorized } from './curriculumCategories';

export function CategorySelect({ categories, value, onChange, label, className }: {
  categories: readonly CurriculumCategory[];
  value: string;
  onChange: (category: string) => void;
  label?: string;
  className?: string;
}) {
  return <select className={className} aria-label={label} value={categories.some(({ id }) => id === value) ? value : uncategorized.id}
    onChange={(event) => onChange(event.target.value)}>
    {categories.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
  </select>;
}

export function CategoryManager({ categories, courses, onSave, onRemove, onClose }: {
  categories: CurriculumCategory[];
  courses: CurriculumCourse[];
  onSave: (category: CurriculumCategory) => void;
  onRemove: (id: string, replacement: string) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();
  const [selected, setSelected] = useState<string | null>(categories[0]?.id ?? null);
  const current = categories.find(({ id }) => id === selected);
  useEffect(() => {
    const panel = dialog.current;
    panel?.showModal();
    return () => panel?.close();
  }, []);

  return <dialog className="curriculum-category-dialog" aria-labelledby={heading} ref={dialog}
    onCancel={(event) => { event.preventDefault(); onClose(); }}>
    <header>
      <h3 id={heading}>Gestionar categorías</h3>
      <button className="icon-button" type="button" aria-label="Cerrar gestión de categorías" onClick={onClose}><X size={18} /></button>
    </header>
    <div className="category-manager-body">
      <label>Categoría
        <select value={current?.id ?? ''} onChange={(event) => setSelected(event.target.value || null)}>
          {categories.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          <option value="">Nueva categoría</option>
        </select>
      </label>
      {current && <button className="ghost-button category-new" type="button" onClick={() => setSelected(null)}>
        <Plus size={15} aria-hidden="true" /> Nueva categoría
      </button>}
      <CategoryForm key={current?.id ?? 'new'} category={current} categories={categories}
        count={current ? courses.filter(({ block }) => block === current.id).length : 0}
        onSave={(category) => { onSave(category); setSelected(category.id); }}
        onRemove={(id, replacement) => { onRemove(id, replacement); setSelected(replacement === uncategorized.id ? null : replacement); }} />
    </div>
  </dialog>;
}

function CategoryForm({ category, categories, count, onSave, onRemove }: {
  category?: CurriculumCategory;
  categories: CurriculumCategory[];
  count: number;
  onSave: (category: CurriculumCategory) => void;
  onRemove: (id: string, replacement: string) => void;
}) {
  const [name, setName] = useState(category?.name ?? '');
  const [color, setColor] = useState(category?.color ?? '#5b9bd5');
  const [unit, setUnit] = useState<CurriculumCategory['unit']>(category?.unit ?? 'courses');
  const [target, setTarget] = useState(category?.target?.toString() ?? '');
  const [remove, setRemove] = useState(false);
  const [replacement, setReplacement] = useState(uncategorized.id);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  return <form className="category-manager-form" onSubmit={(event) => {
    event.preventDefault();
    const trimmed = name.trim();
    const key = categoryNameKey(trimmed);
    const duplicate = [uncategorized, ...categories].some((item) => item.id !== category?.id && categoryNameKey(item.name) === key);
    const goal = target === '' ? null : Number(target);
    if (!trimmed || duplicate) {
      setNotice('');
      setError(duplicate ? 'Ya existe una categoría con ese nombre.' : 'Escribe el nombre de la categoría.');
      return;
    }
    if (goal !== null && (!Number.isSafeInteger(goal) || goal < 1)) {
      setNotice('');
      setError('La meta debe ser un número entero positivo.');
      return;
    }
    onSave({ ...(category ?? createCategory(trimmed)), name: trimmed, color, unit, target: goal });
    setError('');
    setNotice('Cambios guardados.');
  }}>
    <div className="category-manager-fields">
      <label>Nombre<input required maxLength={80} value={name} onChange={(event) => setName(event.target.value)} /></label>
      <label>Color<input type="color" value={color} onChange={(event) => setColor(event.target.value)} /></label>
      <label>Medir en<select value={unit} onChange={(event) => setUnit(event.target.value === 'credits' ? 'credits' : 'courses')}>
        <option value="courses">Ramos</option><option value="credits">Créditos</option>
      </select></label>
      <label>Meta opcional<input type="number" min="1" step="1" placeholder="Total asignado" value={target} onChange={(event) => setTarget(event.target.value)} /></label>
    </div>
    <div className="category-manager-actions">
      <button className="primary-button" type="submit">{category ? 'Guardar cambios' : 'Crear categoría'}</button>
      {category && !remove && <button className="ghost-button" type="button" onClick={() => setRemove(true)}>Eliminar categoría</button>}
    </div>
    {error && <p role="alert">{error}</p>}
    {notice && <p role="status">{notice}</p>}
    {remove && category && <div className="category-remove">
      <p>{count === 1 ? '1 ramo se reasignará.' : `${count} ramos se reasignarán.`}</p>
      <label>Reasignar a
        <CategorySelect categories={[...categories.filter(({ id }) => id !== category.id), uncategorized]} value={replacement} onChange={setReplacement} />
      </label>
      <div className="category-manager-actions">
        <button className="ghost-button" type="button" onClick={() => setRemove(false)}>Cancelar</button>
        <button className="delete-button" type="button" onClick={() => onRemove(category.id, replacement)}>Confirmar eliminación</button>
      </div>
    </div>}
  </form>;
}
