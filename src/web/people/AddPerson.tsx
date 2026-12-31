import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type KeyboardEvent } from 'react';
import { callApi } from '../api/client.ts';

interface AddPersonProps {
  /** Says what the button is for on this screen. */
  label: string;
  onAdded?: (id: string) => void;
}

/** A button that opens into a name to fill in. It works inside another form. */
export function AddPerson({ label, onAdded }: AddPersonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [name, setName] = useState('');
  const queryClient = useQueryClient();

  const adding = useMutation({
    mutationFn: async () => {
      const id = crypto.randomUUID();
      await callApi('PUT', '/people', { id, name });
      return id;
    },
    onSuccess: async (id) => {
      await queryClient.invalidateQueries();
      onAdded?.(id);
      setName('');
      setIsOpen(false);
    },
  });

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key !== 'Enter') return;
    event.preventDefault(); // Enter would save the whole expense instead.
    adding.mutate();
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
        onClick={() => adding.mutate()}
        disabled={adding.isPending}
      >
        Add
      </button>
      {adding.isError && (
        <span className="problem" role="alert">
          {adding.error.message}
        </span>
      )}
    </span>
  );
}
