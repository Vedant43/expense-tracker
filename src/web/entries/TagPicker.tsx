import { useState } from 'react';
import { NameButton } from '../components/NameButton.tsx';

const MAX_SHOWN = 12;

interface TagPickerProps {
  /** Tags used before, most recent first. */
  recentTags: string[];
  selected: string[];
  onChange: (tags: string[]) => void;
}

/** Groups expenses across categories, such as everything from one trip. */
export function TagPicker({ recentTags, selected, onChange }: TagPickerProps) {
  const [startsOpen] = useState(selected.length > 0);
  const choices = [...new Set([...recentTags.slice(0, MAX_SHOWN), ...selected])];

  function toggle(tag: string) {
    onChange(
      selected.includes(tag) ? selected.filter((other) => other !== tag) : [...selected, tag],
    );
  }

  function addTag(name: string) {
    const typed = name.trim();
    const isTyped = (tag: string) => tag.toLowerCase() === typed.toLowerCase();
    if (!typed || selected.some(isTyped)) return;
    onChange([...selected, recentTags.find(isTyped) ?? typed]);
  }

  return (
    <details className="more" open={startsOpen}>
      <summary>Tags</summary>
      <fieldset className="chips">
        <legend>Tags</legend>
        {choices.map((tag) => (
          <label key={tag} className="chip">
            <input type="checkbox" checked={selected.includes(tag)} onChange={() => toggle(tag)} />
            {tag}
          </label>
        ))}
        <NameButton label="New tag" save={addTag} />
      </fieldset>
    </details>
  );
}
