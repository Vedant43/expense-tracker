import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { OverpaymentChoice } from '../../shared/api.ts';
import { ApiError, callApi } from '../api/client.ts';
import { useGoBack } from '../layout/useGoBack.ts';
import { toEntry, type AnyDraft } from './draft.ts';

/** Holds a draft and saves it. A failed save keeps everything that was typed. */
export function useEntryForm<SomeDraft extends AnyDraft>(initialDraft: SomeDraft) {
  const [draft, setDraft] = useState(initialDraft);
  const queryClient = useQueryClient();
  const goBack = useGoBack();

  const saving = useMutation({
    mutationFn: (choices: OverpaymentChoice[]) => {
      const entry = toEntry(draft);
      return choices.length === 0
        ? callApi('PUT', '/entries', entry)
        : callApi('PUT', '/entries/overpaid', { entry, choices });
    },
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

  const apiError = saving.error instanceof ApiError ? saving.error : undefined;
  return {
    draft,
    change,
    save: () => saving.mutate([]),
    /** Saves again, saying what happened to money that was paid too much. */
    saveWithChoices: (choices: OverpaymentChoice[]) => saving.mutate(choices),
    overpayments: apiError?.overpayments,
    dismissProblem: () => saving.reset(),
    isSaving: saving.isPending,
    problem: saving.error?.message,
    isInvalid: (field: string) => field === apiError?.field,
  };
}
