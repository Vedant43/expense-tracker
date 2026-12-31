import { Icon, ICON_CHOICES, type IconName } from '../components/Icon.tsx';

interface IconPickerProps {
  selected: IconName;
  onSelect: (name: IconName) => void;
}

export function IconPicker({ selected, onSelect }: IconPickerProps) {
  return (
    <fieldset className="icon-picker">
      <legend>Icon</legend>
      {ICON_CHOICES.map((name) => (
        <label key={name}>
          <input
            type="radio"
            name="icon"
            className="visually-hidden"
            aria-label={name}
            checked={name === selected}
            onChange={() => onSelect(name)}
          />
          <Icon name={name} />
        </label>
      ))}
    </fieldset>
  );
}
