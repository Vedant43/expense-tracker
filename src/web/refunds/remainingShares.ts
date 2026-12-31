import { ME, sum } from '../../money/index.ts';
import type { ExpenseEntry, Refund } from '../../shared/api.ts';

export interface RemainingShare {
  person: string;
  amount: number;
}

/** Each person's share of the bill, less what earlier refunds took off. */
export function getRemainingShares(
  { amount, split }: Pick<ExpenseEntry, 'amount' | 'split'>,
  refunds: Refund[],
): RemainingShare[] {
  const reductions = refunds.flatMap(({ shareReductions }) => shareReductions);
  const shares = split ?? [{ person: ME, share: amount }];
  return shares.map(({ person, share }) => ({
    person,
    amount: share - sum(reductions.filter((r) => r.person === person).map((r) => r.amount)),
  }));
}
