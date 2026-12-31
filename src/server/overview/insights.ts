import { mySpendingByLine } from '../../money/index.ts';
import type { ExpenseEntry, Insights, SpendingEntry, TreatEntry } from '../../shared/api.ts';
import type { Transaction } from '../database/connection.ts';
import { loadLedger } from './ledger.ts';

export interface DateRange {
  /** Both "YYYY-MM-DD", and both included. */
  from: string;
  to: string;
}

/** Everything in a range of dates, with what each expense really cost me by category. */
export async function getInsights(tx: Transaction, { from, to }: DateRange): Promise<Insights> {
  const { entries, ledger } = await loadLedger(tx);
  const bills = new Map(ledger.bills.map((bill) => [bill.id, bill]));

  function toSpending(entry: ExpenseEntry | TreatEntry): SpendingEntry {
    const bill = bills.get(entry.id);
    const parts = bill
      ? mySpendingByLine(ledger, bill).map(({ subcategoryId, amount }) => ({
          subcategoryId,
          amount,
        }))
      : [{ subcategoryId: entry.subcategoryId, amount: 0 }]; // A treat costs me nothing.
    return { entry, parts };
  }

  const inRange = entries.filter(({ happenedAt }) => {
    const date = happenedAt.slice(0, 10);
    return date >= from && date <= to;
  });
  return {
    spending: inRange
      .filter((entry) => entry.type === 'expense' || entry.type === 'treat')
      .map(toSpending),
    moneyIn: inRange.filter((entry) => entry.type === 'money_in'),
    savings: inRange.filter((entry) => entry.type === 'savings'),
  };
}
