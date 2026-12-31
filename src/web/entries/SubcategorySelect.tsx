import type { Category } from '../../shared/api.ts';

interface SubcategorySelectProps {
  label: string;
  categories: Category[];
  selectedId: string;
  onSelect: (id: string) => void;
}

/** Every expense subcategory in one list. Archived ones appear only when chosen. */
export function SubcategorySelect({
  label,
  categories,
  selectedId,
  onSelect,
}: SubcategorySelectProps) {
  return (
    <select
      className="blank"
      aria-label={label}
      value={selectedId}
      onChange={(event) => onSelect(event.target.value)}
    >
      <option value="" disabled>
        Choose
      </option>
      {categories
        .filter(({ kind }) => kind === 'expense')
        .map((category) => (
          <optgroup key={category.id} label={category.name}>
            {category.subcategories
              .filter(({ id, archived }) => id === selectedId || !(archived || category.archived))
              .map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
          </optgroup>
        ))}
    </select>
  );
}
