import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import type { Entry } from '../../shared/api.ts';
import { callApi } from '../api/client.ts';
import { Sheet } from '../components/Sheet.tsx';
import { formatRupees } from '../format.ts';

/** A Delete button that asks before it deletes. */
export function DeleteEntry({ entry }: { entry: Entry }) {
  const [isAsking, setIsAsking] = useState(false);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const deleting = useMutation({
    mutationFn: () =>
      callApi('DELETE', `/entries/${entry.type}/${entry.id}?version=${entry.version}`),
    onSuccess: async () => {
      // Leave first, so this screen does not try to load the deleted entry again.
      await navigate('/history');
      await queryClient.invalidateQueries();
    },
  });

  return (
    <>
      <button className="button button-quiet" onClick={() => setIsAsking(true)}>
        Delete
      </button>
      {isAsking && (
        <Sheet title="Delete this entry?" onClose={() => setIsAsking(false)}>
          <p>
            {[entry.amount && formatRupees(entry.amount), entry.description]
              .filter(Boolean)
              .join(' · ') || 'This treat'}
            . This cannot be undone.
          </p>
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
            Delete entry
          </button>
        </Sheet>
      )}
    </>
  );
}
