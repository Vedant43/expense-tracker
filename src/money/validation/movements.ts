import type { Ledger } from '../types.ts';
import type { ProblemCollector } from './problems.ts';

function checkDifferentAccounts(
  id: string,
  fromAccountId: string,
  toAccountId: string,
  problems: ProblemCollector,
): void {
  problems.checkAccount(id, fromAccountId);
  problems.checkAccount(id, toAccountId);
  if (fromAccountId === toAccountId) {
    problems.add('SAME_ACCOUNT', id, 'Choose two different accounts.');
  }
}

export function checkTreats(ledger: Ledger, problems: ProblemCollector): void {
  for (const treat of ledger.treats) {
    if (treat.value !== null) problems.checkAmountOrZero(treat.id, treat.value);
  }
}

export function checkMoneyIn(ledger: Ledger, problems: ProblemCollector): void {
  for (const income of ledger.moneyIn) {
    problems.checkPositiveAmount(income.id, income.amount);
    problems.checkAccount(income.id, income.accountId);
  }
}

export function checkTransfers(ledger: Ledger, problems: ProblemCollector): void {
  for (const transfer of ledger.transfers) {
    problems.checkPositiveAmount(transfer.id, transfer.amount);
    checkDifferentAccounts(transfer.id, transfer.fromAccountId, transfer.toAccountId, problems);
  }
}

export function checkSavings(ledger: Ledger, problems: ProblemCollector): void {
  for (const move of ledger.savings) {
    problems.checkPositiveAmount(move.id, move.amount);
    if (move.how === 'across') {
      checkDifferentAccounts(move.id, move.accountId, move.toAccountId, problems);
    } else {
      problems.checkAccount(move.id, move.accountId);
    }
  }
}

export function checkLoans(ledger: Ledger, problems: ProblemCollector): void {
  for (const loan of ledger.loans) {
    problems.checkCount(loan.id, loan.installmentsPaidBefore, 0);
    if (loan.referenceValue !== undefined) {
      problems.checkPositiveAmount(loan.id, loan.referenceValue);
    }
    if (loan.totalInstallments !== undefined) {
      problems.checkCount(loan.id, loan.totalInstallments, 1);
    }
  }
}
