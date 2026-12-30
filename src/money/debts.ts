import { sum } from './split.ts';
import { ME, type Bill, type Ledger, type PersonId, type Refund } from './types.ts';

export interface Debt {
  from: PersonId;
  to: PersonId;
  amount: number;
}

/** Everyone with a share, a payment or a refund on this bill, in a stable order. */
function participants(bill: Bill, refunds: Refund[]): PersonId[] {
  return [
    ...new Set([
      ...bill.shares.map((s) => s.person),
      ...bill.payments.map((p) => p.person),
      ...refunds.map((r) => r.receivedBy),
    ]),
  ];
}

const amountFor = (rows: { person: PersonId; amount: number }[], person: PersonId) =>
  sum(rows.filter((row) => row.person === person).map((row) => row.amount));

/** What a person is responsible for once refunds are taken off. */
export function effectiveShare(bill: Bill, refunds: Refund[], person: PersonId): number {
  return (
    amountFor(bill.shares, person) -
    amountFor(
      refunds.flatMap((r) => r.shareReductions),
      person,
    )
  );
}

/**
 * Who owes whom on one bill, before any repayments.
 *
 * Paid minus responsible share gives each person's credit or debt. Debtors are
 * then matched to creditors in the order people were added to the bill.
 */
export function billDebts(bill: Bill, allRefunds: Refund[]): Debt[] {
  const refunds = allRefunds.filter((r) => r.billId === bill.id);
  const positions = participants(bill, refunds).map((person) => ({
    person,
    net:
      amountFor(bill.payments, person) -
      sum(refunds.filter((r) => r.receivedBy === person).map((r) => r.amount)) -
      effectiveShare(bill, refunds, person),
  }));
  const creditors = positions.filter((p) => p.net > 0);
  const debts: Debt[] = [];
  for (const debtor of positions.filter((p) => p.net < 0)) {
    let owes = -debtor.net;
    for (const creditor of creditors) {
      const amount = Math.min(owes, creditor.net);
      if (amount === 0) continue;
      debts.push({ from: debtor.person, to: creditor.person, amount });
      creditor.net -= amount;
      owes -= amount;
    }
  }
  return debts;
}

/**
 * One person's position with me on one bill. Positive amounts mean they owe me,
 * negative amounts mean I owe them.
 */
export interface BillPosition {
  billId: string;
  person: PersonId;
  /** The debt the bill created. */
  original: number;
  /** How much of it repayments, offsets and forgiveness have closed. */
  closed: number;
  /** original - closed. */
  outstanding: number;
}

export function billPositions(ledger: Ledger): BillPosition[] {
  const positions = new Map<string, BillPosition>();
  const at = (billId: string, person: PersonId) => {
    const key = JSON.stringify([billId, person]);
    let position = positions.get(key);
    if (!position)
      positions.set(key, (position = { billId, person, original: 0, closed: 0, outstanding: 0 }));
    return position;
  };

  for (const bill of ledger.bills) {
    for (const debt of billDebts(bill, ledger.refunds)) {
      if (debt.to === ME) at(bill.id, debt.from).original += debt.amount;
      else if (debt.from === ME) at(bill.id, debt.to).original -= debt.amount;
      // Debts between two friends stay on the bill and out of my balances.
    }
  }
  for (const settlement of ledger.settlements) {
    const sign = settlement.direction === 'received' ? 1 : -1;
    for (const { target, amount } of settlement.allocations) {
      if (target.kind === 'bill') at(target.billId, settlement.person).closed += sign * amount;
    }
  }
  for (const offset of ledger.offsets) {
    for (const { billId, amount } of offset.theyOweMe) at(billId, offset.person).closed += amount;
    for (const { billId, amount } of offset.iOweThem) at(billId, offset.person).closed -= amount;
  }
  for (const { billId, person, amount } of ledger.forgiven) at(billId, person).closed += amount;

  for (const position of positions.values())
    position.outstanding = position.original - position.closed;
  return [...positions.values()];
}

/** Money from a settlement that is not tied to any bill or paid back yet. */
export interface Credit {
  settlementId: string;
  person: PersonId;
  /** Positive: they hold my money. Negative: I hold theirs. */
  amount: number;
}

export function credits(ledger: Ledger): Credit[] {
  const paidBack = new Map<string, number>();
  for (const { target, amount } of ledger.settlements.flatMap((s) => s.allocations)) {
    if (target.kind === 'credit')
      paidBack.set(target.settlementId, (paidBack.get(target.settlementId) ?? 0) + amount);
  }
  return ledger.settlements
    .map((s) => {
      const left = s.amount - sum(s.allocations.map((a) => a.amount)) - (paidBack.get(s.id) ?? 0);
      return {
        settlementId: s.id,
        person: s.person,
        amount: s.direction === 'paid' ? left : left === 0 ? 0 : -left,
      };
    })
    .filter((credit) => credit.amount !== 0);
}

export interface Balance {
  owedToMe: number;
  iOwe: number;
}

/** Both directions are kept apart. Unrelated debts never cancel silently. */
export function balances(ledger: Ledger): { total: Balance; byPerson: Map<PersonId, Balance> } {
  const total: Balance = { owedToMe: 0, iOwe: 0 };
  const byPerson = new Map<PersonId, Balance>();
  const add = (person: PersonId, amount: number) => {
    let balance = byPerson.get(person);
    if (!balance) byPerson.set(person, (balance = { owedToMe: 0, iOwe: 0 }));
    for (const target of [total, balance]) {
      if (amount > 0) target.owedToMe += amount;
      else target.iOwe -= amount;
    }
  };
  for (const position of billPositions(ledger))
    if (position.outstanding !== 0) add(position.person, position.outstanding);
  for (const credit of credits(ledger)) add(credit.person, credit.amount);
  return { total, byPerson };
}
