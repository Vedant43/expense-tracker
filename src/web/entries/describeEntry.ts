import type { Entry, Lists } from '../../shared/api.ts';
import { formatRupees } from '../format.ts';

export interface EntryDescription {
  title: string;
  detail: string;
  amount: string;
}

/** Says in words what kind of entry it is, so colour is never needed to tell. */
export function describeEntry(entry: Entry, lists: Lists): EntryDescription {
  const account = entry.accountId ? findName(lists.accounts, entry.accountId) : '';
  const amount = formatRupees(entry.amount);

  switch (entry.type) {
    case 'expense': {
      const subcategory = findSubcategoryName(lists, entry.subcategoryId);
      return {
        title: entry.description || subcategory,
        detail: joinParts(entry.description && subcategory, entry.place, account),
        amount,
      };
    }
    case 'money_in': {
      const subcategory = findSubcategoryName(lists, entry.subcategoryId);
      return {
        title: entry.description || subcategory,
        detail: joinParts('Money In', entry.receivedFrom, account),
        amount: `+${amount}`,
      };
    }
    case 'transfer': {
      const destination = findName(lists.accounts, entry.toAccountId);
      return {
        title: entry.description || 'Transfer',
        detail: joinParts(entry.description && 'Transfer', `${account} → ${destination}`),
        amount,
      };
    }
  }
}

const joinParts = (...parts: string[]) => parts.filter(Boolean).join(' · ');

function findName(items: { id: string; name: string }[], id: string): string {
  return items.find((item) => item.id === id)?.name ?? 'Unknown';
}

/** Many categories have an "Other", so its category is named too. */
function findSubcategoryName({ categories }: Lists, id: string): string {
  for (const category of categories) {
    const subcategory = category.subcategories.find((choice) => choice.id === id);
    if (subcategory?.name === 'Other') return `${category.name}: Other`;
    if (subcategory) return subcategory.name;
  }
  return 'Unknown';
}
