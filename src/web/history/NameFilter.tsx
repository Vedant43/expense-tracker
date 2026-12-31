interface NameFilterProps {
  label: string;
  /** Says that nothing is filtered, such as "any place". */
  anyLabel: string;
  names: string[];
  selected: string;
  onSelect: (name: string) => void;
}

export function NameFilter({ label, anyLabel, names, selected, onSelect }: NameFilterProps) {
  const choices = selected && !names.includes(selected) ? [selected, ...names] : names;
  return (
    <select
      className="blank"
      aria-label={label}
      value={selected}
      onChange={(event) => onSelect(event.target.value)}
    >
      <option value="">{anyLabel}</option>
      {choices.map((name) => (
        <option key={name}>{name}</option>
      ))}
    </select>
  );
}
