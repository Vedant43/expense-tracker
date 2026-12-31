import type { Choice } from './ChoiceChips.tsx';

interface SentenceSelectProps {
  label: string;
  choices: Choice[];
  selectedId: string;
  onSelect: (id: string) => void;
  invalid: boolean;
}

/** A blank in a sentence, filled from a list. The sentence itself is the visible label. */
export function SentenceSelect({
  label,
  choices,
  selectedId,
  onSelect,
  invalid,
}: SentenceSelectProps) {
  return (
    <select
      className="blank"
      aria-label={label}
      value={selectedId}
      onChange={(event) => onSelect(event.target.value)}
      aria-invalid={invalid}
    >
      {!selectedId && <option value="">choose</option>}
      {choices.map(({ id, name }) => (
        <option key={id} value={id}>
          {name}
        </option>
      ))}
    </select>
  );
}
