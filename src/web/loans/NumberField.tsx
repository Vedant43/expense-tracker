interface NumberFieldProps {
  label: string;
  /** Empty when not filled in. */
  value: number | null;
  onChange: (value: number | null) => void;
}

/** A whole number. Ignores anything that is not a digit. */
export function NumberField({ label, value, onChange }: NumberFieldProps) {
  function handleChange(text: string) {
    const digits = text.replace(/\D/g, '');
    onChange(digits === '' ? null : Number(digits));
  }

  return (
    <label className="field">
      {label}
      <input
        inputMode="numeric"
        autoComplete="off"
        maxLength={13}
        value={value ?? ''}
        onChange={(event) => handleChange(event.target.value)}
      />
    </label>
  );
}
