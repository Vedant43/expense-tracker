import { useMutation } from '@tanstack/react-query';
import { useState, type KeyboardEvent } from 'react';

interface NameButtonProps {
  /** Says what the button is for on this screen. */
  label: string;
  /** Given when renaming. Without it, something new is added. */
  currentName?: string;
  save: (name: string) => Promise<void> | void;
}

/** A button that opens into a name to fill in. It works inside another form. */
export function NameButton({ label, currentName, save }: NameButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [name, setName] = useState(currentName ?? '');
  const isNew = currentName === undefined;

  const saving = useMutation({
    mutationFn: async () => {
      await save(name);
    },
    onSuccess: () => {
      if (isNew) setName('');
      setIsOpen(false);
    },
  });

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key !== 'Enter') return;
    event.preventDefault(); // Enter would save the whole expense instead.
    saving.mutate();
  }

  if (!isOpen) {
    return (
      <button type="button" className="text-button" onClick={() => setIsOpen(true)}>
        {label}
      </button>
    );
  }
  return (
    <span className="add-person">
      <input
        className="blank"
        aria-label="Name"
        value={name}
        onChange={(event) => setName(event.target.value)}
        onKeyDown={handleKeyDown}
        maxLength={60}
        autoComplete="off"
        autoFocus
      />
      <button
        type="button"
        className="text-button"
        onClick={() => saving.mutate()}
        disabled={saving.isPending}
      >
        {isNew ? 'Add' : 'Save'}
      </button>
      {saving.isError && (
        <span className="problem" role="alert">
          {saving.error.message}
        </span>
      )}
    </span>
  );
}
