import { useId } from 'react';

export interface Choice {
  id: string;
  name: string;
}

interface ChoiceChipsProps {
  label: string;
  choices: Choice[];
  selectedId: string;
  onSelect: (id: string) => void;
  invalid?: boolean;
}

/** One choice from a short list, all visible at once. */
export function ChoiceChips({
  label,
  choices,
  selectedId,
  onSelect,
  invalid = false,
}: ChoiceChipsProps) {
  const groupName = useId();
  return (
    <fieldset className="chips" data-invalid={invalid}>
      <legend>{label}</legend>
      {choices.map(({ id, name }) => (
        <label key={id} className="chip">
          <input
            type="radio"
            name={groupName}
            checked={id === selectedId}
            onChange={() => onSelect(id)}
          />
          {name}
        </label>
      ))}
    </fieldset>
  );
}
