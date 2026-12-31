import type { ExpenseEntry } from './api.ts';

/** Stands for me wherever a person is named by their id. */
export const ME = 'me';

/** What an expense cost me, whoever paid for it. */
export function getMyShare({ amount, split }: Pick<ExpenseEntry, 'amount' | 'split'>): number {
  if (!split) return amount;
  return split.find(({ person }) => person === ME)?.share ?? 0;
}
