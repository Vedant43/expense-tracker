import type { ExpenseEntry, Lists } from '../../shared/api.ts';
import { localNow } from '../localTime.ts';
import type { Draft } from './draft.ts';

function newDraftBase(lists: Lists) {
  return {
    id: crypto.randomUUID(),
    version: 0,
    happenedAt: localNow(),
    amount: '',
    accountId: lists.accounts.find((account) => account.isDefault)?.id ?? '',
    description: '',
  };
}

export function newExpenseDraft(lists: Lists): Draft<ExpenseEntry> {
  return { ...newDraftBase(lists), type: 'expense', subcategoryId: '', place: '', notes: '' };
}
