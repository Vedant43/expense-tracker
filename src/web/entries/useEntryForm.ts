import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { Entry, OverpaymentChoice, SimilarEntry } from '../../shared/api.ts';
import { ApiError, callApi } from '../api/client.ts';
import { useGoBack } from '../layout/useGoBack.ts';
import { toEntry, type AnyDraft } from './draft.ts';

/** Holds a draft and saves it. A failed save keeps everything that was typed. */
export function useEntryForm<SomeDraft extends AnyDraft>(initialDraft: SomeDraft) {
  const [draft, setDraft] = useState(initialDraft);
  const [similarEntry, setSimilarEntry] = useState<Entry | null>(null);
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

  const comparing = useMutation({
    mutationFn: () => findSimilar(toEntry(draft)),
    onSuccess: (similar) => {
      if (similar) setSimilarEntry(similar);
      else saving.mutate([]);
    },
  });

  function save() {
    if (draft.version === 0) comparing.mutate();
    else saving.mutate([]);
  }

  function saveAnyway() {
    setSimilarEntry(null);
    saving.mutate([]);
  }

  function change(changes: Partial<SomeDraft>) {
    setDraft((current) => ({ ...current, ...changes }));
    if (saving.isError) saving.reset();
  }

  const apiError = saving.error instanceof ApiError ? saving.error : undefined;
  return {
    draft,
    change,
    save,
    similar: similarEntry && {
      entry: similarEntry,
      onSaveAnyway: saveAnyway,
      onClose: () => setSimilarEntry(null),
    },
    /** Saves again, saying what happened to money that was paid too much. */
    saveWithChoices: (choices: OverpaymentChoice[]) => saving.mutate(choices),
    overpayments: apiError?.overpayments,
    dismissProblem: () => saving.reset(),
    isSaving: comparing.isPending || saving.isPending,
    problem: saving.error?.message,
    isInvalid: (field: string) => field === apiError?.field,
  };
}

/** Only a convenience: when it cannot be checked, the entry is saved as usual. */
async function findSimilar(entry: Entry): Promise<Entry | null> {
  try {
    return (await callApi<SimilarEntry>('POST', '/entries/similar', entry)).entry;
  } catch {
    return null;
  }
}
