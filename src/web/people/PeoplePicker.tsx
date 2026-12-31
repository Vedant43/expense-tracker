import type { Person } from '../../shared/api.ts';
import { NamePerson } from './NamePerson.tsx';

interface PeoplePickerProps {
  people: Person[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  invalid: boolean;
}

/** Who was there. Archived people appear only when chosen. */
export function PeoplePicker({ people, selectedIds, onChange, invalid }: PeoplePickerProps) {
  const choices = people.filter(({ id, archived }) => !archived || selectedIds.includes(id));

  function toggle(id: string) {
    const isSelected = selectedIds.includes(id);
    onChange(isSelected ? selectedIds.filter((other) => other !== id) : [...selectedIds, id]);
  }

  return (
    <fieldset className="chips titled-chips" data-invalid={invalid}>
      <legend>With people</legend>
      {choices.map(({ id, name }) => (
        <label key={id} className="chip">
          <input type="checkbox" checked={selectedIds.includes(id)} onChange={() => toggle(id)} />
          {name}
        </label>
      ))}
      <NamePerson label="Someone new" onSaved={(id) => onChange([...selectedIds, id])} />
    </fieldset>
  );
}
