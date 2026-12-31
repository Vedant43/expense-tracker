import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type KeyboardEvent } from 'react';
import type { Person } from '../../shared/api.ts';
import { callApi } from '../api/client.ts';

interface NamePersonProps {
  /** Says what the button is for on this screen. */
  label: string;
  /** Given when renaming. Without it, a new person is added. */
  person?: Pick<Person, 'id' | 'name'>;
  onSaved?: (id: string) => void;
}

/** A button that opens into a name to fill in. It works inside another form. */
export function NamePerson({ label, person, onSaved }: NamePersonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [name, setName] = useState(person?.name ?? '');
  const queryClient = useQueryClient();

  const saving = useMutation({
    mutationFn: async () => {
      const id = person?.id ?? crypto.randomUUID();
      await callApi('PUT', '/people', { id, name });
      return id;
    },
    onSuccess: async (id) => {
      await queryClient.invalidateQueries();
      onSaved?.(id);
      if (!person) setName('');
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
        {person ? 'Save' : 'Add'}
      </button>
      {saving.isError && (
        <span className="problem" role="alert">
          {saving.error.message}
        </span>
      )}
    </span>
  );
}
