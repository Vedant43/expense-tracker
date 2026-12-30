import { sum } from '../split.ts';
import { ME, type Bill, type Ledger } from '../types.ts';
import type { ProblemCollector } from './problems.ts';

export function checkBills(ledger: Ledger, problems: ProblemCollector): void {
  const loanIds = new Set(ledger.loans.map((loan) => loan.id));

  for (const bill of ledger.bills) {
    checkBillAmounts(bill, problems);
    checkMyCategoryAmounts(bill, problems);
    if (bill.loanId !== undefined && !loanIds.has(bill.loanId)) {
      problems.add('UNKNOWN_LOAN', bill.id, 'This loan no longer exists.');
    }
  }
}

function checkBillAmounts(bill: Bill, problems: ProblemCollector): void {
  problems.checkPositiveAmount(bill.id, bill.total);

  if (bill.lines.length === 0) {
    problems.add('CATEGORY_REQUIRED', bill.id, 'Choose a category and subcategory.');
  }
  for (const line of bill.lines) problems.checkPositiveAmount(bill.id, line.amount);

  problems.checkUniquePeople(bill.id, bill.shares);
  for (const share of bill.shares) problems.checkAmountOrZero(bill.id, share.amount);

  for (const payment of bill.payments) {
    problems.checkPositiveAmount(bill.id, payment.amount);
    if (payment.person === ME) problems.checkAccount(bill.id, payment.accountId);
    else problems.checkNoAccount(bill.id, payment.accountId);
  }

  problems.checkAddsUp(bill.id, 'The categories', bill.lines, bill.total);
  problems.checkAddsUp(bill.id, 'The shares', bill.shares, bill.total);
  problems.checkAddsUp(bill.id, 'The payments', bill.payments, bill.total);
}

/** Applies only when the owner chose how their share divides between categories. */
function checkMyCategoryAmounts(bill: Bill, problems: ProblemCollector): void {
  const isCustomized = bill.lines.some((line) => line.myAmount !== undefined);
  if (!isCustomized) return;

  const myAmounts = bill.lines.map((line) => ({ amount: line.myAmount ?? 0 }));
  for (const { amount } of myAmounts) problems.checkAmountOrZero(bill.id, amount);

  const myShares = bill.shares.filter((share) => share.person === ME);
  const myShare = sum(myShares.map((share) => share.amount));
  problems.checkAddsUp(bill.id, 'Your category amounts', myAmounts, myShare);

  if (bill.lines.some((line) => (line.myAmount ?? 0) > line.amount)) {
    problems.add(
      'LINE_SHARE_TOO_LARGE',
      bill.id,
      'Your part of a category cannot be more than that category cost.',
    );
  }
}
