import type { Category } from '../../shared/api.ts';
import { Icon } from '../components/Icon.tsx';
import { categoryIcon } from './entryIcon.ts';

interface CategoryTilesProps {
  categories: Category[];
  selectedId: string;
  onSelect: (id: string) => void;
  invalid: boolean;
}

export function CategoryTiles({ categories, selectedId, onSelect, invalid }: CategoryTilesProps) {
  return (
    <fieldset className="tiles" data-invalid={invalid}>
      <legend className="visually-hidden">Category</legend>
      {categories.map(({ id, name, icon }) => (
        <label key={id} className="tile">
          <input
            type="radio"
            name="category"
            checked={id === selectedId}
            onChange={() => onSelect(id)}
          />
          <Icon name={categoryIcon({ name, icon })} />
          {name}
        </label>
      ))}
    </fieldset>
  );
}
