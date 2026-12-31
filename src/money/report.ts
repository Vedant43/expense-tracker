import { effectiveShare } from './debts.ts';
import { apportion, sum } from './split.ts';
import { ME, type Bill, type Ledger } from './types.ts';

/** First and last day, both included. */
export interface Period {
  from: string;
  to: string;
}

export const month = (yearMonth: string): Period => ({
  from: `${yearMonth}-01`,
  to: `${yearMonth}-31`,
});

const inside = (period: Period | undefined) => (row: { date: string }) =>
  !period || (row.date >= period.from && row.date <= period.to);

/** What a bill cost me, by line: my share, less refunds, plus debts I forgave. */
export function mySpendingByLine(
  ledger: Ledger,
  bill: Bill,
): { lineId: string; subcategoryId: string; amount: number }[] {
  const myShare = sum(bill.shares.filter((s) => s.person === ME).map((s) => s.amount));
  const weights = bill.lines.map((line) => line.amount);
  const mine = bill.lines.some((line) => line.myAmount !== undefined)
    ? bill.lines.map((line) => line.myAmount ?? 0)
    : apportion(myShare, weights);

  const refunds = ledger.refunds.filter((r) => r.billId === bill.id);
  // Refunds for a named line come off first, then general ones are spread out.
  for (const refund of refunds.toSorted((a, b) => Number(!a.lineId) - Number(!b.lineId))) {
    const reduction = sum(
      refund.shareReductions.filter((s) => s.person === ME).map((s) => s.amount),
    );
    const parts = refund.lineId
      ? bill.lines.map((line) => (line.id === refund.lineId ? reduction : 0))
      : apportion(reduction, mine);
    parts.forEach((part, i) => (mine[i]! -= part));
  }

  const forgiven = sum(ledger.forgiven.filter((f) => f.billId === bill.id).map((f) => f.amount));
  apportion(forgiven, weights).forEach((part, i) => (mine[i]! += part));

  return bill.lines.map((line, i) => ({
    lineId: line.id,
    subcategoryId: line.subcategoryId,
    amount: mine[i]!,
  }));
}

export interface CashMovement {
  date: string;
  accountId: string;
  /** Positive: into the account. Negative: out of it. */
  amount: number;
  source: 'bill' | 'refund' | 'settlement' | 'money_in' | 'transfer' | 'savings';
  sourceId: string;
  /** Between my own accounts, so not part of net cash flow. */
  internal: boolean;
}

/** Every movement of my own money, on the day it moved. */
export function cashMovements(ledger: Ledger): CashMovement[] {
  const moves: CashMovement[] = [];
  const add = (
    source: CashMovement['source'],
    row: { id: string; date: string },
    accountId: string | undefined,
    amount: number,
    internal = false,
  ) => {
    if (accountId === undefined) throw new Error(`${source} ${row.id} has no account`);
    moves.push({ date: row.date, accountId, amount, source, sourceId: row.id, internal });
  };

  for (const bill of ledger.bills)
    for (const payment of bill.payments)
      if (payment.person === ME) add('bill', bill, payment.accountId, -payment.amount);
  for (const refund of ledger.refunds)
    if (refund.receivedBy === ME) add('refund', refund, refund.accountId, refund.amount);
  for (const s of ledger.settlements)
    add('settlement', s, s.accountId, s.direction === 'received' ? s.amount : -s.amount);
  for (const income of ledger.moneyIn) add('money_in', income, income.accountId, income.amount);
  for (const t of ledger.transfers) {
    add('transfer', t, t.fromAccountId, -t.amount, true);
    add('transfer', t, t.toAccountId, t.amount, true);
  }
  for (const s of ledger.savings) {
    if (s.how === 'external')
      add('savings', s, s.accountId, s.direction === 'add' ? -s.amount : s.amount);
    if (s.how === 'across') {
      add('savings', s, s.accountId, -s.amount, true);
      add('savings', s, s.toAccountId, s.amount, true);
    }
  }
  return moves;
}

export interface Report {
  spending: number;
  moneyIn: number;
  cashIn: number;
  cashOut: number;
  netCashFlow: number;
  /** Savings and investments added, less those withdrawn or released. */
  netContributions: number;
  spendingBySubcategory: Map<string, number>;
}

/** Leave out the period to report on everything. */
export function report(ledger: Ledger, period?: Period): Report {
  const isInside = inside(period);
  const spendingBySubcategory = new Map<string, number>();
  for (const bill of ledger.bills.filter(isInside)) {
    for (const { subcategoryId, amount } of mySpendingByLine(ledger, bill)) {
      spendingBySubcategory.set(
        subcategoryId,
        (spendingBySubcategory.get(subcategoryId) ?? 0) + amount,
      );
    }
  }
  const external = cashMovements(ledger)
    .filter((m) => !m.internal && isInside(m))
    .map((m) => m.amount);
  const cashIn = sum(external.filter((amount) => amount > 0));
  const cashOut = sum(external.filter((amount) => amount < 0).map((amount) => -amount));
  return {
    spending: sum(spendingBySubcategory.values()),
    moneyIn: sum(ledger.moneyIn.filter(isInside).map((row) => row.amount)),
    cashIn,
    cashOut,
    netCashFlow: cashIn - cashOut,
    netContributions: sum(
      ledger.savings.filter(isInside).map((s) => (s.direction === 'add' ? s.amount : -s.amount)),
    ),
    spendingBySubcategory,
  };
}

/** My spending on each day that has a bill, keyed by date. */
export function spendingByDay(ledger: Ledger, period?: Period): Map<string, number> {
  const days = new Map<string, number>();
  for (const bill of ledger.bills.filter(inside(period))) {
    const spending = sum(mySpendingByLine(ledger, bill).map((line) => line.amount));
    days.set(bill.date, (days.get(bill.date) ?? 0) + spending);
  }
  return days;
}

/** The figures shown on one bill. Reports keep each payment in its own month. */
export function billSummary(ledger: Ledger, bill: Bill) {
  const refunds = ledger.refunds.filter((r) => r.billId === bill.id);
  const myPayment = sum(bill.payments.filter((p) => p.person === ME).map((p) => p.amount));
  let receivedBack = 0;
  let repaid = 0;
  for (const s of ledger.settlements) {
    const amount = sum(
      s.allocations
        .filter((a) => a.target.kind === 'bill' && a.target.billId === bill.id)
        .map((a) => a.amount),
    );
    if (s.direction === 'received') receivedBack += amount;
    else repaid += amount;
  }
  const refunded = sum(refunds.filter((r) => r.receivedBy === ME).map((r) => r.amount));
  return {
    myShare: effectiveShare(bill, refunds, ME),
    mySpending: sum(mySpendingByLine(ledger, bill).map((line) => line.amount)),
    myPayment,
    receivedBack,
    repaid,
    refunded,
    netCashPaid: myPayment + repaid - receivedBack - refunded,
  };
}

/** How often I had something, treats included, and what it cost me. */
export function visits(
  ledger: Ledger,
  subcategoryId: string,
  period?: Period,
): { count: number; spent: number } {
  const isInside = inside(period);
  const bills = ledger.bills.filter(
    (b) => isInside(b) && b.lines.some((l) => l.subcategoryId === subcategoryId),
  );
  const treats = ledger.treats.filter((t) => isInside(t) && t.subcategoryId === subcategoryId);
  return {
    count: bills.length + treats.length,
    spent: sum(
      bills
        .flatMap((b) => mySpendingByLine(ledger, b))
        .filter((l) => l.subcategoryId === subcategoryId)
        .map((l) => l.amount),
    ),
  };
}

export function loanProgress(ledger: Ledger, loanId: string) {
  const loan = ledger.loans.find((l) => l.id === loanId);
  if (!loan) throw new Error(`No loan ${loanId}`);
  const installments = ledger.bills.filter((b) => b.loanId === loanId);
  return {
    installmentsPaid: loan.installmentsPaidBefore + installments.length,
    totalInstallments: loan.totalInstallments,
    spentSoFar: sum(installments.flatMap((b) => mySpendingByLine(ledger, b)).map((l) => l.amount)),
  };
}
