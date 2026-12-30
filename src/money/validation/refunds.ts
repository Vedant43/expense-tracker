import { mySpendingByLine } from '../report.ts';
import { sum } from '../split.ts';
import { ME, type Bill, type Ledger, type PersonAmount, type Refund } from '../types.ts';
import { formatRupees, type ProblemCollector } from './problems.ts';

export function checkRefunds(ledger: Ledger, problems: ProblemCollector): void {
  const billsById = new Map(ledger.bills.map((bill) => [bill.id, bill]));
  for (const refund of ledger.refunds) {
    checkRefund(refund, problems);
    checkRefundMatchesBill(refund, billsById.get(refund.billId), problems);
  }

  for (const bill of ledger.bills) {
    const refunds = ledger.refunds.filter((refund) => refund.billId === bill.id);
    checkRefundTotals(bill, refunds, problems);
    checkCategoryRefunds(ledger, bill, refunds, problems);
  }
}

function checkRefund(refund: Refund, problems: ProblemCollector): void {
  problems.checkPositiveAmount(refund.id, refund.amount);
  if (refund.receivedBy === ME) problems.checkAccount(refund.id, refund.accountId);
  else problems.checkNoAccount(refund.id, refund.accountId);

  const { shareReductions } = refund;
  problems.checkUniquePeople(refund.id, shareReductions);
  for (const reduction of shareReductions) {
    problems.checkAmountOrZero(refund.id, reduction.amount);
  }
  problems.checkAddsUp(refund.id, 'The share reductions', shareReductions, refund.amount);
}

function checkRefundMatchesBill(
  refund: Refund,
  bill: Bill | undefined,
  problems: ProblemCollector,
): void {
  if (!bill) {
    problems.add('UNKNOWN_BILL', refund.id, 'The original expense no longer exists.');
    return;
  }
  if (refund.date < bill.date) {
    const message = 'A refund cannot be earlier than the expense.';
    problems.add('REFUND_BEFORE_BILL', refund.id, message);
  }
  if (refund.lineId !== undefined && !bill.lines.some((line) => line.id === refund.lineId)) {
    const message = 'The refunded category is no longer on this expense.';
    problems.add('UNKNOWN_LINE', refund.id, message);
  }
}

function checkRefundTotals(bill: Bill, refunds: Refund[], problems: ProblemCollector): void {
  const refunded = sum(refunds.map((refund) => refund.amount));
  if (refunded > bill.total) {
    problems.add(
      'REFUND_TOO_LARGE',
      bill.id,
      `Refunds of ${formatRupees(refunded)} are more than the ${formatRupees(bill.total)} paid.`,
    );
  }

  const reductions = refunds.flatMap((refund) => refund.shareReductions);
  const people = new Set(reductions.map((reduction) => reduction.person));
  for (const person of people) {
    const totalFor = (rows: PersonAmount[]) =>
      sum(rows.filter((row) => row.person === person).map((row) => row.amount));
    if (totalFor(reductions) > totalFor(bill.shares)) {
      const message = "A refund cannot reduce someone's share below zero.";
      problems.add('REFUND_EXCEEDS_SHARE', bill.id, message);
    }
  }
}

function checkCategoryRefunds(
  ledger: Ledger,
  bill: Bill,
  refunds: Refund[],
  problems: ProblemCollector,
): void {
  const categoryRefunds = refunds.filter((refund) => refund.lineId !== undefined);
  if (categoryRefunds.length === 0) return;

  // My part of each category can only be calculated once the bill itself is sound.
  if ([bill, ...refunds].some((record) => problems.hasProblem(record.id))) return;

  for (const line of bill.lines) {
    const lineRefunds = categoryRefunds.filter((refund) => refund.lineId === line.id);
    if (sum(lineRefunds.map((refund) => refund.amount)) > line.amount) {
      const message = 'A refund cannot be more than that category cost.';
      problems.add('REFUND_EXCEEDS_LINE', bill.id, message);
    }
  }

  const onlyCategoryRefunds: Ledger = { ...ledger, refunds: categoryRefunds, forgiven: [] };
  if (mySpendingByLine(onlyCategoryRefunds, bill).some((line) => line.amount < 0)) {
    const message = 'Your part of the refund is more than your part of that category.';
    problems.add('REFUND_EXCEEDS_LINE_SHARE', bill.id, message);
  }
}
