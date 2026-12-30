import { emptyLedger, ME, type Ledger } from '../../money/index.ts';
import type { Entry } from '../../shared/api.ts';

/** Turns saved entries into the facts the money rules work with. */
export function toLedger(entries: Entry[]): Ledger {
  const ledger = emptyLedger();

  for (const entry of entries) {
    const { id, amount, accountId } = entry;
    const date = entry.happenedAt.slice(0, 10);

    switch (entry.type) {
      case 'expense':
        ledger.bills.push({
          id,
          date,
          total: amount,
          lines: [{ id: `${id}-line`, subcategoryId: entry.subcategoryId, amount }],
          shares: [{ person: ME, amount }],
          payments: [{ person: ME, amount, accountId }],
        });
        break;
      case 'money_in':
        ledger.moneyIn.push({ id, date, amount, accountId, subcategoryId: entry.subcategoryId });
        break;
      case 'transfer':
        ledger.transfers.push({
          id,
          date,
          amount,
          fromAccountId: accountId,
          toAccountId: entry.toAccountId,
        });
        break;
    }
  }
  return ledger;
}
