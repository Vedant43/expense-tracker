import type { Ledger } from '../types.ts';
import { checkBills } from './bills.ts';
import {
  checkLoans,
  checkMoneyIn,
  checkSavings,
  checkTransfers,
  checkTreats,
} from './movements.ts';
import { ProblemCollector, type Problem } from './problems.ts';
import { checkRefunds } from './refunds.ts';
import { checkForgivenDebts, checkOffsets, checkSettlements } from './settlements.ts';

export type { Problem } from './problems.ts';

/**
 * Checks every money rule that has only one right answer. An empty list means
 * the ledger reconciles. Overpayments are not listed here, because the owner has
 * to choose what happens to them.
 *
 * `today` is the user's local date.
 */
export function checkLedger(ledger: Ledger, today: string): Problem[] {
  const problems = new ProblemCollector();

  checkDates(ledger, today, problems);
  checkBills(ledger, problems);
  checkTreats(ledger, problems);
  checkRefunds(ledger, problems);
  checkSettlements(ledger, problems);
  checkOffsets(ledger, problems);
  checkForgivenDebts(ledger, problems);
  checkMoneyIn(ledger, problems);
  checkTransfers(ledger, problems);
  checkSavings(ledger, problems);
  checkLoans(ledger, problems);

  return problems.problems;
}

function checkDates(ledger: Ledger, today: string, problems: ProblemCollector): void {
  const datedRecords = [
    ...ledger.bills,
    ...ledger.treats,
    ...ledger.refunds,
    ...ledger.settlements,
    ...ledger.offsets,
    ...ledger.forgiven,
    ...ledger.moneyIn,
    ...ledger.transfers,
    ...ledger.savings,
  ];
  for (const { id, date } of datedRecords) problems.checkDate(id, date, today);
}
