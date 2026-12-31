import { NameButton } from './NameButton.tsx';

const MAX_SHOWN = 12;

interface NameChipsProps {
  title: string;
  /** On the button for a name that is not shown. */
  addLabel: string;
  /** Names used before, most recent first. */
  recent: string[];
  selected: string[];
  /** A newly chosen name comes last. */
  onChange: (names: string[]) => void;
}

/** Names to tap, so the same one is never typed twice. */
export function NameChips({ title, addLabel, recent, selected, onChange }: NameChipsProps) {
  const choices = [...new Set([...recent.slice(0, MAX_SHOWN), ...selected])];

  function toggle(name: string) {
    onChange(
      selected.includes(name) ? selected.filter((other) => other !== name) : [...selected, name],
    );
  }

  /** Uses the spelling from last time, so one place never becomes two. */
  function add(text: string) {
    const typed = text.trim();
    const isTyped = (name: string) => name.toLowerCase() === typed.toLowerCase();
    if (!typed || selected.some(isTyped)) return;
    onChange([...selected, recent.find(isTyped) ?? typed]);
  }

  return (
    <fieldset className="chips titled-chips">
      <legend>{title}</legend>
      {choices.map((name) => (
        <label key={name} className="chip">
          <input type="checkbox" checked={selected.includes(name)} onChange={() => toggle(name)} />
          {name}
        </label>
      ))}
      <NameButton label={addLabel} save={add} />
    </fieldset>
  );
}
