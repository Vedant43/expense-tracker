import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { Category, MovedEntries } from '../../shared/api.ts';
import { callApi } from '../api/client.ts';
import { SubcategorySelect } from '../entries/SubcategorySelect.tsx';

interface MoveEntriesProps {
  fromId: string;
  /** Of the same kind. */
  categories: Category[];
}

/** Gives the entries of a subcategory to another one, so this one can be deleted. */
export function MoveEntries({ fromId, categories }: MoveEntriesProps) {
  const [toId, setToId] = useState('');
  const queryClient = useQueryClient();
  const moving = useMutation({
    mutationFn: () =>
      callApi<MovedEntries>('PUT', `/lists/subcategories/${fromId}/entries`, { toId }),
    onSuccess: () => queryClient.invalidateQueries(),
  });
  const choices = categories.map((category) => ({
    ...category,
    subcategories: category.subcategories.filter(({ id }) => id !== fromId),
  }));

  return (
    <div className="move-entries">
      <p className="muted">
        Archive hides it from new entries and keeps the old ones as they are. To delete it, move its
        entries first.
      </p>
      <p className="sentence">
        Move its entries to{' '}
        <SubcategorySelect
          label="Move its entries to"
          categories={choices}
          selectedId={toId}
          onSelect={setToId}
        />
      </p>
      {toId && (
        <button
          className="button button-quiet"
          onClick={() => moving.mutate()}
          disabled={moving.isPending}
        >
          Move entries
        </button>
      )}
      {moving.isSuccess && <p role="status">Moved: {moving.data.count}.</p>}
      {moving.isError && (
        <p className="problem" role="alert">
          {moving.error.message}
        </p>
      )}
    </div>
  );
}
