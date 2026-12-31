import { emptyLedger, ME, type Bill, type Ledger } from '../../money/index.ts';
import type { Entry, ExpenseEntry } from '../../shared/api.ts';
import type { Transaction } from '../database/connection.ts';
import { findEntries } from '../entries/queries.ts';

/** Every entry, and the facts calculated from them. Totals always use everything. */
export async function loadLedger(tx: Transaction): Promise<{ entries: Entry[]; ledger: Ledger }> {
  const { entries } = await findEntries(tx, {}, Number.MAX_SAFE_INTEGER - 1);
  return { entries, ledger: toLedger(entries) };
}

/** Turns saved entries into the facts the money rules work with. */
export function toLedger(entries: Entry[]): Ledger {
  const ledger = emptyLedger();

  for (const entry of entries) {
    const { id } = entry;
    const date = entry.happenedAt.slice(0, 10);

    switch (entry.type) {
      case 'expense':
        ledger.bills.push(toBill(entry, date));
        break;
      case 'treat':
        ledger.treats.push({
          id,
          date,
          giver: entry.giverId,
          subcategoryId: entry.subcategoryId,
          value: entry.amount,
        });
        break;
      case 'money_in':
        ledger.moneyIn.push({
          id,
          date,
          amount: entry.amount,
          accountId: entry.accountId,
          subcategoryId: entry.subcategoryId,
        });
        break;
      case 'transfer':
        ledger.transfers.push({
          id,
          date,
          amount: entry.amount,
          fromAccountId: entry.accountId,
          toAccountId: entry.toAccountId,
        });
        break;
    }
  }
  return ledger;
}

function toBill(entry: ExpenseEntry, date: string): Bill {
  const { id, amount, accountId, subcategoryId, companions } = entry;
  const parts = entry.split ?? [{ person: ME, share: amount, paid: amount }];
  return {
    id,
    date,
    total: amount,
    lines: [{ id: `${id}-line`, subcategoryId, amount }],
    shares: parts.map(({ person, share }) => ({ person, amount: share })),
    payments: parts
      .filter(({ paid }) => paid > 0)
      .map(({ person, paid }) =>
        person === ME && accountId ? { person, amount: paid, accountId } : { person, amount: paid },
      ),
    companions,
  };
}
