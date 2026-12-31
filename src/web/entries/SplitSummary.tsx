import { billDebts, ME, sum, type Debt } from '../../money/index.ts';
import type { Person, SplitPart } from '../../shared/api.ts';
import { formatRupees } from '../format.ts';
import { getPersonName } from '../people/personName.ts';
import type { PayMode } from './splitDraft.ts';

interface SplitSummaryProps {
  people: Person[];
  total: number;
  mode: PayMode;
  split: SplitPart[] | null;
}

/** Says in plain words what saving will do. */
export function SplitSummary({ people, total, mode, split }: SplitSummaryProps) {
  return (
    <div className="split-summary" aria-live="polite">
      {describeSplit(people, total, mode, split).map((line) => (
        <p key={line}>{line}</p>
      ))}
    </div>
  );
}

function describeSplit(
  people: Person[],
  total: number,
  mode: PayMode,
  split: SplitPart[] | null,
): string[] {
  const mySpending = (amount: number) => `Your spending: ${formatRupees(amount)}`;
  if (!split) {
    return [mySpending(total), 'Everyone paid their own share, so nobody owes anything.'];
  }
  if (mode === 'treat') {
    return [mySpending(total), 'Your treat, so nobody owes you anything.'];
  }

  const shares = sum(split.map(({ share }) => share));
  const payments = sum(split.map(({ paid }) => paid));
  if (shares !== total) return [doesNotAddUp('Shares', shares, total)];
  if (payments !== total) return [doesNotAddUp('Payments', payments, total)];

  const me = split.find(({ person }) => person === ME);
  const debts = findDebts(split, total).map((debt) => describeDebt(people, debt));
  return [
    `${mySpending(me?.share ?? 0)}. You paid ${formatRupees(me?.paid ?? 0)}.`,
    ...(debts.length > 0 ? debts : ['Nobody owes anything.']),
  ];
}

const doesNotAddUp = (label: string, actual: number, total: number) =>
  `${label} add up to ${formatRupees(actual)}, not ${formatRupees(total)}.`;

function findDebts(split: SplitPart[], total: number): Debt[] {
  const bill = {
    id: '',
    date: '',
    total,
    lines: [],
    shares: split.map(({ person, share }) => ({ person, amount: share })),
    payments: split.map(({ person, paid }) => ({ person, amount: paid })),
  };
  return billDebts(bill, []);
}

function describeDebt(people: Person[], { from, to, amount }: Debt): string {
  const rupees = formatRupees(amount);
  if (to === ME) return `${getPersonName(people, from)} owes you ${rupees}.`;
  if (from === ME) return `You owe ${getPersonName(people, to)} ${rupees}.`;
  const [debtor, creditor] = [getPersonName(people, from), getPersonName(people, to)];
  return `${debtor} owes ${creditor} ${rupees}, which stays out of your totals.`;
}
