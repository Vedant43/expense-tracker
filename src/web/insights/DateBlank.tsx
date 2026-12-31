import { useState } from 'react';
import { today } from '../localTime.ts';

/** While a year is being typed, "2026" passes through "0002". */
const EARLIEST = '1900-01-01';

interface DateBlankProps {
  label: string;
  /** "YYYY-MM-DD" */
  value: string;
  onChange: (date: string) => void;
}

/** A date in a sentence. A half-typed date stays in the field, but is not used yet. */
export function DateBlank({ label, value, onChange }: DateBlankProps) {
  const [typed, setTyped] = useState<string>();

  function handleChange(date: string) {
    setTyped(date);
    if (date >= EARLIEST && date <= today()) onChange(date);
  }

  return (
    <input
      type="date"
      className="blank"
      aria-label={label}
      value={typed ?? value}
      max={today()}
      onChange={(event) => handleChange(event.target.value)}
      onBlur={() => setTyped(undefined)}
    />
  );
}
