import { useState } from 'react';
import type { Person } from '../../shared/api.ts';
import { NamePerson } from './NamePerson.tsx';

interface PeoplePickerProps {
  people: Person[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  invalid: boolean;
}

/** Closed until needed, because most expenses are only mine. Archived people appear only when chosen. */
export function PeoplePicker({ people, selectedIds, onChange, invalid }: PeoplePickerProps) {
  const [startsOpen] = useState(selectedIds.length > 0);
  const choices = people.filter(({ id, archived }) => !archived || selectedIds.includes(id));

  function toggle(id: string) {
    const isSelected = selectedIds.includes(id);
    onChange(isSelected ? selectedIds.filter((other) => other !== id) : [...selectedIds, id]);
  }

  return (
    <details className="more" open={startsOpen}>
      <summary>With people</summary>
      <fieldset className="chips" data-invalid={invalid}>
        <legend>People</legend>
        {choices.map(({ id, name }) => (
          <label key={id} className="chip">
            <input type="checkbox" checked={selectedIds.includes(id)} onChange={() => toggle(id)} />
            {name}
          </label>
        ))}
        <NamePerson label="Someone new" onSaved={(id) => onChange([...selectedIds, id])} />
      </fieldset>
    </details>
  );
}
