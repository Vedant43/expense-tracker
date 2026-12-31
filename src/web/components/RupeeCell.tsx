interface RupeeCellProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
}

/** An amount inside a table. Ignores anything that is not a digit. Empty means zero. */
export function RupeeCell({ label, value, onChange }: RupeeCellProps) {
  return (
    <input
      aria-label={label}
      inputMode="numeric"
      autoComplete="off"
      placeholder="0"
      maxLength={13}
      value={value === 0 ? '' : value}
      onChange={(event) => onChange(Number(event.target.value.replace(/\D/g, '')))}
    />
  );
}
