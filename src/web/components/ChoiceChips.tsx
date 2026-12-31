import { useId } from 'react';

export interface Choice<Id extends string = string> {
  id: Id;
  name: string;
}

interface ChoiceChipsProps<Id extends string> {
  label: string;
  choices: Choice<Id>[];
  selectedId: Id;
  onSelect: (id: Id) => void;
  invalid?: boolean;
  className?: string;
}

/** One choice from a short list, all visible at once. */
export function ChoiceChips<Id extends string>({
  label,
  choices,
  selectedId,
  onSelect,
  invalid = false,
  className = '',
}: ChoiceChipsProps<Id>) {
  const groupName = useId();
  return (
    <fieldset className={`chips ${className}`} data-invalid={invalid}>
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
