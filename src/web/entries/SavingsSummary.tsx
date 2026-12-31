import type { Account, SavingsEntry } from '../../shared/api.ts';
import { formatRupees } from '../format.ts';
import type { Draft } from './draft.ts';
import { toTotal } from './splitDraft.ts';

interface SavingsSummaryProps {
  draft: Draft<SavingsEntry>;
  accounts: Account[];
}

/** Says what saving will do, because the same amount can move or stay where it is. */
export function SavingsSummary({ draft, accounts }: SavingsSummaryProps) {
  const total = toTotal(draft.amount);
  if (total === 0) return null;
  const nameOf = (id: string | null) =>
    accounts.find((account) => account.id === id)?.name ?? 'the other account';

  return (
    <div className="split-summary" aria-live="polite">
      <p>
        {describeMove(
          draft,
          formatRupees(total),
          nameOf(draft.accountId),
          nameOf(draft.toAccountId),
        )}
      </p>
    </div>
  );
}

function describeMove(
  { direction, how }: Draft<SavingsEntry>,
  amount: string,
  account: string,
  otherAccount: string,
): string {
  const isAdding = direction === 'add';
  switch (how) {
    case 'in_place':
      return isAdding
        ? `${amount} is set aside in ${account}. No money moves.`
        : `${amount} in ${account} is no longer set aside. No money moves.`;
    case 'across':
      return `${amount} moves from ${account} to ${otherAccount}. No separate transfer is needed.`;
    case 'external':
      return isAdding
        ? `${amount} leaves ${account}. It does not count as spending.`
        : `${amount} comes back into ${account}. It does not count as Money In.`;
  }
}
