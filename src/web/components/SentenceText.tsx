import { useId } from 'react';

interface SentenceTextProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  maxLength: number;
  /** Texts used before, offered while typing. */
  suggestions: string[];
}

/** An optional blank in a sentence, filled by typing. */
export function SentenceText({
  label,
  value,
  onChange,
  maxLength,
  suggestions,
}: SentenceTextProps) {
  const listId = useId();
  return (
    <>
      <input
        className="blank"
        aria-label={label}
        placeholder="optional"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        maxLength={maxLength}
        list={listId}
      />
      <datalist id={listId}>
        {suggestions.map((suggestion) => (
          <option key={suggestion} value={suggestion} />
        ))}
      </datalist>
    </>
  );
}
