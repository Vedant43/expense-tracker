import { ME } from '../../money/index.ts';
import type { Entry, ExpenseEntry, Lists } from '../../shared/api.ts';
import { getMyShare } from '../../shared/split.ts';
import { formatRupees } from '../format.ts';

export interface EntryDescription {
  title: string;
  detail: string;
  amount: string;
}

/**
 * Says in words what kind of entry it is, so colour is never needed to tell.
 * `cost` is what an expense really cost me, once refunds and forgiven debts count.
 */
export function describeEntry(entry: Entry, lists: Lists, cost?: number): EntryDescription {
  switch (entry.type) {
    case 'expense': {
      const subcategories = [entry, ...entry.otherCategories]
        .map(({ subcategoryId }) => findSubcategoryName(lists, subcategoryId))
        .join(', ');
      const share = getMyShare(entry);
      const isChanged = cost !== undefined && cost !== share;
      return {
        title: entry.description || subcategories,
        detail: joinParts(
          isChanged ? `Was ${formatRupees(share)}` : '',
          entry.description && subcategories,
          entry.loanId ? findName(lists.loans, entry.loanId) : '',
          entry.place,
          ...describePayment(entry, lists),
          ...entry.tags.map((tag) => `#${tag}`),
        ),
        amount: formatRupees(cost ?? share),
      };
    }
    case 'treat': {
      const subcategory = findSubcategoryName(lists, entry.subcategoryId);
      const worth = entry.amount === null ? '' : `worth ${formatRupees(entry.amount)}`;
      return {
        title: entry.description || subcategory,
        detail: joinParts(
          entry.description && subcategory,
          entry.place,
          `Treated by ${findName(lists.people, entry.giverId)}`,
          worth,
        ),
        amount: 'Treat',
      };
    }
    case 'money_in': {
      const subcategory = findSubcategoryName(lists, entry.subcategoryId);
      const account = findName(lists.accounts, entry.accountId);
      return {
        title: entry.description || subcategory,
        detail: joinParts('Money In', entry.receivedFrom, account),
        amount: `+${formatRupees(entry.amount)}`,
      };
    }
    case 'savings': {
      const subcategory = findSubcategoryName(lists, entry.subcategoryId);
      const account = findName(lists.accounts, entry.accountId);
      const destination = entry.toAccountId && findName(lists.accounts, entry.toAccountId);
      return {
        title: entry.description || subcategory,
        detail: joinParts(
          entry.direction === 'add' ? 'Saved' : 'Withdrawn',
          entry.description && subcategory,
          destination ? `${account} → ${destination}` : account,
        ),
        amount: formatRupees(entry.amount),
      };
    }
    case 'transfer': {
      const account = findName(lists.accounts, entry.accountId);
      const destination = findName(lists.accounts, entry.toAccountId);
      return {
        title: entry.description || 'Transfer',
        detail: joinParts(entry.description && 'Transfer', `${account} → ${destination}`),
        amount: formatRupees(entry.amount),
      };
    }
  }
}

/** The account I paid from, or who paid instead, and who was there. */
function describePayment(
  { amount, accountId, companions, split }: ExpenseEntry,
  { accounts, people }: Lists,
): string[] {
  const nameAll = (ids: string[]) => ids.map((id) => findName(people, id)).join(', ');
  const payers = split?.filter(({ paid }) => paid > 0).map(({ person }) => person) ?? [];
  const others = split?.map(({ person }) => person).filter((person) => person !== ME) ?? companions;
  return [
    split ? `Bill ${formatRupees(amount)}` : '',
    accountId ? findName(accounts, accountId) : `Paid by ${nameAll(payers)}`,
    others.length > 0 ? `With ${nameAll(others)}` : '',
  ];
}

const joinParts = (...parts: string[]) => parts.filter(Boolean).join(' · ');

function findName(items: { id: string; name: string }[], id: string): string {
  return items.find((item) => item.id === id)?.name ?? 'Unknown';
}

/** Many categories have an "Other", so its category is named too. */
export function findSubcategoryName({ categories }: Lists, id: string): string {
  for (const category of categories) {
    const subcategory = category.subcategories.find((choice) => choice.id === id);
    if (subcategory?.name === 'Other') return `${category.name}: Other`;
    if (subcategory) return subcategory.name;
  }
  return 'Unknown';
}
