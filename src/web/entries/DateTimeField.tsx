interface DateTimeFieldProps {
  /** "YYYY-MM-DDTHH:MM:SS" */
  value: string;
  onChange: (value: string) => void;
  invalid: boolean;
}

export function DateTimeField({ value, onChange, invalid }: DateTimeFieldProps) {
  return (
    <label className="field">
      Date and time
      <input
        type="datetime-local"
        value={value.slice(0, 16)}
        onChange={(event) => onChange(event.target.value && `${event.target.value}:00`)}
        aria-invalid={invalid}
      />
    </label>
  );
}
