interface NotesFieldProps {
  value: string;
  onChange: (value: string) => void;
}

export function NotesField({ value, onChange }: NotesFieldProps) {
  return (
    <details className="more">
      <summary>Notes</summary>
      <textarea
        aria-label="Notes"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        maxLength={2000}
        rows={3}
      />
    </details>
  );
}
