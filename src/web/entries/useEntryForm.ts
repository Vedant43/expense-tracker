import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ApiError, callApi } from '../api/client.ts';
import { useGoBack } from '../layout/useGoBack.ts';
import { toEntry, type AnyDraft } from './draft.ts';

/** Holds a draft and saves it. A failed save keeps everything that was typed. */
export function useEntryForm<SomeDraft extends AnyDraft>(initialDraft: SomeDraft) {
  const [draft, setDraft] = useState(initialDraft);
  const queryClient = useQueryClient();
  const goBack = useGoBack();

  const saving = useMutation({
    mutationFn: () => callApi('PUT', '/entries', toEntry(draft)),
    onSuccess: async () => {
      // Every total and list may have changed.
      await queryClient.invalidateQueries();
      goBack();
    },
  });

  function change(changes: Partial<SomeDraft>) {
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
