import { useId } from 'react';

interface AmountFieldProps {
  value: string;
  onChange: (value: string) => void;
  invalid: boolean;
}

export function AmountField({ value, onChange, invalid }: AmountFieldProps) {
  const inputId = useId();
  return (
    <div className="amount">
      <label htmlFor={inputId}>Amount</label>
      <span aria-hidden="true">₹</span>
      <input
        id={inputId}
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
