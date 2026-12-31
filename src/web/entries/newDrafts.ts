import type {
  ExpenseEntry,
  Lists,
  MoneyInEntry,
  SavingsEntry,
  TransferEntry,
} from '../../shared/api.ts';
import { localNow } from '../localTime.ts';
import { newId } from '../newId.ts';
import type { Draft } from './draft.ts';

function newDraftBase(lists: Lists) {
  return {
    id: newId(),
    version: 0,
    happenedAt: localNow(),
    amount: '',
    accountId: lists.accounts.find((account) => account.isDefault)?.id ?? '',
    description: '',
  };
}

export function newExpenseDraft(lists: Lists): Draft<ExpenseEntry> {
  return {
    ...newDraftBase(lists),
    type: 'expense',
    subcategoryId: '',
    place: '',
    notes: '',
    companions: [],
    split: null,
    loanId: null,
    otherCategories: [],
    tags: [],
    items: [],
  };
}

/** Starts at the first choice in the lists, which is Employment → Salary. */
export function newMoneyInDraft(lists: Lists): Draft<MoneyInEntry> {
  const firstCategory = lists.categories.find(
    ({ kind, archived }) => kind === 'money_in' && !archived,
  );
  const firstSubcategory = firstCategory?.subcategories.find(({ archived }) => !archived);
  return {
    ...newDraftBase(lists),
    type: 'money_in',
    subcategoryId: firstSubcategory?.id ?? '',
    receivedFrom: '',
    notes: '',
  };
}

export function newSavingsDraft(lists: Lists): Draft<SavingsEntry> {
  return {
    ...newDraftBase(lists),
    type: 'savings',
    direction: 'add',
    how: 'in_place',
    subcategoryId: '',
    toAccountId: null,
  };
}

export function newTransferDraft(lists: Lists): Draft<TransferEntry> {
  return { ...newDraftBase(lists), type: 'transfer', toAccountId: '' };
}
