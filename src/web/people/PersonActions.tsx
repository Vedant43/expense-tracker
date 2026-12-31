import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import type { Person } from '../../shared/api.ts';
import { callApi } from '../api/client.ts';
import { Sheet } from '../components/Sheet.tsx';

/** Archiving hides somebody from new expenses. Their history always stays. */
export function PersonActions({ person }: { person: Person }) {
  const [isDeleting, setIsDeleting] = useState(false);
  const { id, archived } = person;
  const queryClient = useQueryClient();
  const archiving = useMutation({
    mutationFn: () => callApi('PUT', `/people/${id}/archived`, { archived: !archived }),
    onSuccess: () => queryClient.invalidateQueries(),
  });

  return (
    <>
      {archived && <p className="muted">Archived, so not offered on new expenses.</p>}
      {archiving.isError && (
        <p className="problem" role="alert">
          {archiving.error.message}
        </p>
      )}
      <div className="entry-actions">
        <button
          className="button button-quiet"
          onClick={() => archiving.mutate()}
          disabled={archiving.isPending}
        >
          {archived ? 'Restore' : 'Archive'}
        </button>
        <button className="button button-quiet" onClick={() => setIsDeleting(true)}>
          Delete person
        </button>
      </div>
      {isDeleting && <DeletePerson person={person} onClose={() => setIsDeleting(false)} />}
    </>
  );
}

function DeletePerson({ person, onClose }: { person: Person; onClose: () => void }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const deleting = useMutation({
    mutationFn: () => callApi('DELETE', `/people/${person.id}`),
    onSuccess: async () => {
      // Leave first, so this screen does not try to load the deleted person again.
      await navigate('/people');
      await queryClient.invalidateQueries();
    },
  });

  return (
    <Sheet title={`Delete ${person.name}?`} onClose={onClose}>
      <p>This works only for somebody who is not on any saved entry.</p>
      {deleting.isError && (
        <p className="problem" role="alert">
          {deleting.error.message}
        </p>
      )}
      <button
        className="button button-danger"
        onClick={() => deleting.mutate()}
        disabled={deleting.isPending}
      >
        Yes, delete
      </button>
    </Sheet>
  );
}
