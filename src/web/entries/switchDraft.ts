import type { ExpenseEntry, Lists, TreatEntry } from '../../shared/api.ts';
import type { Draft } from './draft.ts';
import { newExpenseDraft } from './newDrafts.ts';
import { getOthers, splitBetween, type PayMode } from './splitDraft.ts';

/** A treat is saved as its own kind of entry, so choosing one changes the draft. */
export function toTreatDraft(draft: Draft<ExpenseEntry>): Draft<TreatEntry> {
  const { id, version, happenedAt, amount, description, subcategoryId, place, notes } = draft;
  const giverId = getOthers(draft)[0] ?? '';
  return {
    ...{ id, version, happenedAt, amount, description, subcategoryId, place, notes },
    type: 'treat',
    giverId,
  };
}

export function toExpenseDraft(
  draft: Draft<TreatEntry>,
  mode: PayMode,
  lists: Lists,
): Draft<ExpenseEntry> {
  const { id, version, happenedAt, amount, description, subcategoryId, place, notes } = draft;
  const others = draft.giverId ? [draft.giverId] : [];
  return {
    ...newExpenseDraft(lists),
    ...{ id, version, happenedAt, amount, description, subcategoryId, place, notes },
    ...splitBetween(others, mode, amount),
  };
}
