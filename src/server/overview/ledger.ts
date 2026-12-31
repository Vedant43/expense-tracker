import {
  emptyLedger,
  ME,
  mySpendingByLine,
  sum,
  type Bill,
  type Ledger,
  type Loan as MoneyLoan,
  type Refund as MoneyRefund,
  type SavingsMove,
} from '../../money/index.ts';
import type {
  Costs,
  Entry,
  ExpenseEntry,
  Loan,
  Refund,
  SavingsEntry,
  Settlement,
} from '../../shared/api.ts';
import { getMainAmount } from '../../shared/categories.ts';
import type { Transaction } from '../database/connection.ts';
import { findEntries } from '../entries/queries.ts';
import { findLoans } from '../loans/queries.ts';
import { findRefunds } from '../refunds/queries.ts';
import { findSettlements } from '../settlements/queries.ts';

interface LoadedLedger {
  entries: Entry[];
  settlements: Settlement[];
  refunds: Refund[];
  ledger: Ledger;
}

/** Everything saved, and the facts to calculate from. Totals always use everything. */
export async function loadLedger(tx: Transaction): Promise<LoadedLedger> {
  const { entries } = await findEntries(tx, {}, Number.MAX_SAFE_INTEGER - 1);
  const settlements = await findSettlements(tx);
  const ledger = toLedger(entries);
  for (const settlement of settlements) addSettlement(ledger, settlement);
  ledger.loans.push(...(await findLoans(tx)).map(toMoneyLoan));
  const refunds = await findRefunds(tx);
  ledger.refunds.push(...refunds.map(toMoneyRefund));
  return { entries, settlements, refunds, ledger };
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
      case 'savings':
        ledger.savings.push(toSavingsMove(entry, date));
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

function toSavingsMove(entry: SavingsEntry, date: string): SavingsMove {
  const { id, direction, how, subcategoryId, amount, accountId, toAccountId } = entry;
  const base = { id, date, direction, subcategoryId, amount, accountId };
  if (how !== 'across') return { ...base, how };
  return { ...base, how, toAccountId: toAccountId! };
}

function toBill(entry: ExpenseEntry, date: string): Bill {
  const { id, amount, accountId, subcategoryId, companions, loanId } = entry;
  const parts = entry.split ?? [{ person: ME, share: amount, paid: amount }];
  return {
    id,
    date,
    total: amount,
    lines: [{ subcategoryId, amount: getMainAmount(entry) }, ...entry.otherCategories].map(
      (line) => ({ id: `${id}-${line.subcategoryId}`, ...line }),
    ),
    shares: parts.map(({ person, share }) => ({ person, amount: share })),
    payments: parts
      .filter(({ paid }) => paid > 0)
      .map(({ person, paid }) =>
        person === ME && accountId ? { person, amount: paid, accountId } : { person, amount: paid },
      ),
    companions,
    ...(loanId && { loanId }),
  };
}

function toMoneyLoan(loan: Loan): MoneyLoan {
  const { id, name, referenceValue, totalInstallments, installmentsPaidBefore } = loan;
  return {
    ...{ id, name, installmentsPaidBefore },
    ...(referenceValue && { referenceValue }),
    ...(totalInstallments && { totalInstallments }),
  };
}

export function toMoneyRefund({ happenedAt, accountId, ...refund }: Refund): MoneyRefund {
  return { ...refund, date: happenedAt.slice(0, 10), ...(accountId && { accountId }) };
}

export function getCosts(ledger: Ledger, entries: Entry[]): Costs {
  const listed = new Set(entries.map(({ id }) => id));
  const costs: Costs = {};
  for (const bill of ledger.bills.filter(({ id }) => listed.has(id))) {
    costs[bill.id] = sum(mySpendingByLine(ledger, bill).map(({ amount }) => amount));
  }
  return costs;
}

export function addSettlement(ledger: Ledger, settlement: Settlement): void {
  const { id, personId: person } = settlement;
  const date = settlement.happenedAt.slice(0, 10);

  switch (settlement.type) {
    case 'payment': {
      const { direction, amount, accountId } = settlement;
      const allocations = settlement.allocations.map(({ kind, id: targetId, amount }) => ({
        target: kind === 'bill' ? { kind, billId: targetId } : { kind, settlementId: targetId },
        amount,
      }));
      ledger.settlements.push({ id, date, person, direction, amount, accountId, allocations });
      break;
    }
    case 'set_off': {
      const { theyOweMe, iOweThem } = settlement;
      ledger.offsets.push({ id, date, person, theyOweMe, iOweThem });
      break;
    }
    case 'forgiveness': {
      const { billId, amount } = settlement;
      ledger.forgiven.push({ id, date, person, billId, amount });
      break;
    }
  }
}
