import type { Lists, MoneyInEntry, SavingsEntry } from '../../shared/api.ts';
import { findSubcategoryName } from '../entries/describeEntry.ts';
import { GroupTable } from './GroupTable.tsx';
import type { Group } from './groups.ts';

interface OtherMoneyProps {
  moneyIn: MoneyInEntry[];
  savings: SavingsEntry[];
  lists: Lists;
}

/** Money In and savings, which are never part of spending. */
export function OtherMoney({ moneyIn, savings, lists }: OtherMoneyProps) {
  return (
    <>
      {moneyIn.length > 0 && (
        <section>
          <h2>Money In</h2>
          <GroupTable label="Money In" groups={groupBySubcategory(moneyIn, lists)} />
        </section>
      )}
      {savings.length > 0 && (
        <section>
          <h2>Savings & Investments</h2>
          <p className="muted">Money added, less money withdrawn.</p>
          <GroupTable label="Savings" groups={groupBySubcategory(savings, lists)} />
        </section>
      )}
    </>
  );
}

function groupBySubcategory(entries: (MoneyInEntry | SavingsEntry)[], lists: Lists): Group[] {
  const groups = new Map<string, Group>();
  for (const entry of entries) {
    const { subcategoryId: id } = entry;
    const isWithdrawal = entry.type === 'savings' && entry.direction === 'withdraw';
    const group = groups.get(id) ?? {
      id,
      name: findSubcategoryName(lists, id),
      count: 0,
      amount: 0,
    };
    const amount = group.amount + (isWithdrawal ? -entry.amount : entry.amount);
    groups.set(id, { ...group, count: group.count + 1, amount });
  }
  return [...groups.values()].sort((first, second) => second.amount - first.amount);
}
