import { randomUUID } from 'node:crypto';
import {
  billPositions,
  MoneyError,
  overpayments,
  resolveOverpayment,
  type Ledger,
  type Overpayment,
} from '../../money/index.ts';
import type {
  Entry,
  ExpenseEntry,
  OverpaymentChoice,
  OverpaymentQuestion,
} from '../../shared/api.ts';
import type { Transaction } from '../database/connection.ts';
import { RequestError } from '../errors.ts';
import { loadLedger } from '../overview/ledger.ts';
import { replacePayments } from '../settlements/service.ts';

/** What the owner decided, and when. */
export interface OverpaymentDecision {
  choices: OverpaymentChoice[];
  localNow: string;
}

/**
 * After an edit, somebody may have settled more than they now owe. The owner says
 * what happened to that money. Without an answer, the edit is refused with the question.
 */
export async function settleOverpaid(
  tx: Transaction,
  userId: string,
  billId: string,
  { choices, localNow }: OverpaymentDecision,
): Promise<void> {
  const { entries, ledger } = await loadLedger(tx);
  const overpaid = overpayments(ledger).filter((over) => over.billId === billId);
  if (overpaid.length === 0) return;

  const choiceFor = ({ person }: Overpayment) =>
    choices.find(({ personId }) => personId === person);
  if (!overpaid.every(choiceFor)) throw askAbout(overpaid, ledger, entries);

  let settled = ledger;
  for (const over of overpaid) {
    settled = applyChoice(settled, over, choiceFor(over)!, localNow);
  }
  await replacePayments(tx, userId, ledger.settlements, settled.settlements, localNow);
}

function askAbout(overpaid: Overpayment[], ledger: Ledger, entries: Entry[]): RequestError {
  // Money that was set off or forgiven was never paid, so there is nothing to choose.
  for (const over of overpaid)
    runMoneyRule(() => resolveOverpayment(ledger, over, { kind: 'credit' }));

  const questions = overpaid.map((over): OverpaymentQuestion => ({
    personId: over.person,
    amount: over.amount,
    paidBy: over.paidBy,
    openBills: findBillsWithRoom(over, ledger, entries),
  }));
  const message = 'More than this was already paid. Choose what happened to the extra money.';
  return new RequestError(409, 'OVERPAID', message, 'split', questions);
}

/** The bills with the same person that could take all of the extra money. */
function findBillsWithRoom(over: Overpayment, ledger: Ledger, entries: Entry[]): ExpenseEntry[] {
  const sign = over.paidBy === 'them' ? 1 : -1;
  const billIds = billPositions(ledger)
    .filter(
      ({ person, outstanding }) => person === over.person && outstanding * sign >= over.amount,
    )
    .map(({ billId }) => billId);
  return entries.filter(
    (entry): entry is ExpenseEntry => entry.type === 'expense' && billIds.includes(entry.id),
  );
}

function applyChoice(
  ledger: Ledger,
  over: Overpayment,
  choice: OverpaymentChoice,
  localNow: string,
): Ledger {
  return runMoneyRule(() => {
    switch (choice.kind) {
      case 'credit':
        return resolveOverpayment(ledger, over, { kind: 'credit' });
      case 'move':
        return resolveOverpayment(ledger, over, { kind: 'move', toBillId: choice.toBillId });
      case 'returned':
        return resolveOverpayment(ledger, over, {
          kind: 'returned',
          date: localNow.slice(0, 10),
          accountId: choice.accountId,
          // At most one for each payment that is partly handed back.
          ids: ledger.settlements.map(() => randomUUID()),
        });
    }
  });
}

/** The money rules explain in words why something is not possible. */
function runMoneyRule<Result>(rule: () => Result): Result {
  try {
    return rule();
  } catch (error) {
    if (!(error instanceof MoneyError)) throw error;
    throw new RequestError(409, error.code, error.message, 'split');
  }
}
