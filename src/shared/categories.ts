import type { ExpenseEntry } from './api.ts';

/** What the main category cost: whatever the other categories leave over. */
export function getMainAmount({
  amount,
  otherCategories,
}: Pick<ExpenseEntry, 'amount' | 'otherCategories'>): number {
  return otherCategories.reduce((rest, other) => rest - other.amount, amount);
}
