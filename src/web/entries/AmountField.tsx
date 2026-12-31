interface AmountFieldProps {
  value: string;
  onChange: (value: string) => void;
  invalid: boolean;
}

export function AmountField({ value, onChange, invalid }: AmountFieldProps) {
  return (
    <div className="amount">
      <span aria-hidden="true">₹</span>
      <input
        aria-label="Amount"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        inputMode="numeric"
        autoComplete="off"
        placeholder="0"
        aria-invalid={invalid}
        autoFocus
      />
    </div>
  );
}
