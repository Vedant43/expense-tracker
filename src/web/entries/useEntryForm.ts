import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import type { Entry } from '../../shared/api.ts';
import { ApiError, callApi } from '../api/client.ts';
import { parseAmount, type Draft } from './draft.ts';

/** Holds a draft and saves it. A failed save keeps everything that was typed. */
export function useEntryForm<SavedEntry extends Entry>(initialDraft: Draft<SavedEntry>) {
  const [draft, setDraft] = useState(initialDraft);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const saving = useMutation({
    mutationFn: () => callApi('PUT', '/entries', { ...draft, amount: parseAmount(draft.amount) }),
    onSuccess: async () => {
      // Every total and list may have changed.
      await queryClient.invalidateQueries();
      await navigate('/');
    },
  });

  function change(changes: Partial<Draft<SavedEntry>>) {
    setDraft((current) => ({ ...current, ...changes }));
    if (saving.isError) saving.reset();
  }

  const problemField = saving.error instanceof ApiError ? saving.error.field : undefined;
  return {
    draft,
    change,
    save: () => saving.mutate(),
    isSaving: saving.isPending,
    problem: saving.error?.message,
    isInvalid: (field: string) => field === problemField,
  };
}
