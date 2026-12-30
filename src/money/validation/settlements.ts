import { billPositions, credits } from '../debts.ts';
import { sum } from '../split.ts';
import { ME, type AllocationTarget, type Ledger, type Settlement } from '../types.ts';
import { formatRupees, type ProblemCollector } from './problems.ts';

export function checkSettlements(ledger: Ledger, problems: ProblemCollector): void {
  const billIds = new Set(ledger.bills.map((bill) => bill.id));
  const settlementsById = new Map(ledger.settlements.map((item) => [item.id, item]));

  for (const settlement of ledger.settlements) {
    checkSettlementAmounts(settlement, problems);
    for (const { target } of settlement.allocations) {
      if (target.kind === 'bill') checkBillTarget(settlement, target, billIds, problems);
      else checkCreditTarget(settlement, target, settlementsById, problems);
    }
  }
  checkCreditsNotOverpaid(ledger, settlementsById, problems);
}

function checkSettlementAmounts(settlement: Settlement, problems: ProblemCollector): void {
  const { id, amount, accountId, person, allocations } = settlement;
  problems.checkPositiveAmount(id, amount);
  problems.checkAccount(id, accountId);
  if (person === ME) problems.add('BAD_PERSON', id, 'Choose the other person.');

  for (const allocation of allocations) problems.checkPositiveAmount(id, allocation.amount);
  const allocated = sum(allocations.map((allocation) => allocation.amount));
  if (allocated > amount) {
    problems.add(
      'OVER_ALLOCATED',
      id,
      `${formatRupees(allocated)} is allocated from a payment of ${formatRupees(amount)}.`,
    );
  }
}

function checkBillTarget(
  settlement: Settlement,
  target: Extract<AllocationTarget, { kind: 'bill' }>,
  billIds: Set<string>,
  problems: ProblemCollector,
): void {
  if (billIds.has(target.billId)) return;
  const message = 'This payment covers an expense that no longer exists.';
  problems.add('UNKNOWN_BILL', settlement.id, message);
}

function checkCreditTarget(
  settlement: Settlement,
  target: Extract<AllocationTarget, { kind: 'credit' }>,
  settlementsById: Map<string, Settlement>,
  problems: ProblemCollector,
): void {
  const source = settlementsById.get(target.settlementId);
  if (!source) {
    const message = 'The credit being paid back no longer exists.';
    problems.add('UNKNOWN_CREDIT', settlement.id, message);
    return;
  }
  const isSamePerson = source.person === settlement.person;
  const isOppositeDirection = source.direction !== settlement.direction;
  if (!isSamePerson || !isOppositeDirection) {
    const message = 'Credit must be paid back to the person it came from.';
    problems.add('WRONG_CREDIT', settlement.id, message);
  }
}

function checkCreditsNotOverpaid(
  ledger: Ledger,
  settlementsById: Map<string, Settlement>,
  problems: ProblemCollector,
): void {
  for (const credit of credits(ledger)) {
    // An over-allocated payment already has its own, clearer message.
    if (problems.hasProblem(credit.settlementId)) continue;

    // Credit from money I received is owed by me, so it should be negative.
    const isMyDebt = settlementsById.get(credit.settlementId)?.direction === 'received';
    const isOverpaid = isMyDebt ? credit.amount > 0 : credit.amount < 0;
    if (isOverpaid) {
      const message = 'More credit was paid back than was left.';
      problems.add('CREDIT_OVERPAID', credit.settlementId, message);
    }
  }
}

export function checkOffsets(ledger: Ledger, problems: ProblemCollector): void {
  const billIds = new Set(ledger.bills.map((bill) => bill.id));

  for (const offset of ledger.offsets) {
    const parts = [...offset.theyOweMe, ...offset.iOweThem];
    for (const part of parts) {
      problems.checkPositiveAmount(offset.id, part.amount);
      if (!billIds.has(part.billId)) {
        const message = 'This offset covers an expense that no longer exists.';
        problems.add('UNKNOWN_BILL', offset.id, message);
      }
    }

    const theirTotal = sum(offset.theyOweMe.map((part) => part.amount));
    const myTotal = sum(offset.iOweThem.map((part) => part.amount));
    if (parts.length === 0 || theirTotal !== myTotal) {
      const message = 'Both sides of an offset must be the same amount.';
      problems.add('OFFSET_UNEQUAL', offset.id, message);
    }
  }
}

export function checkForgivenDebts(ledger: Ledger, problems: ProblemCollector): void {
  const billIds = new Set(ledger.bills.map((bill) => bill.id));
  const positions = billPositions(ledger);

  for (const { id, billId, person, amount } of ledger.forgiven) {
    problems.checkPositiveAmount(id, amount);
    if (!billIds.has(billId)) {
      problems.add('UNKNOWN_BILL', id, 'The forgiven expense no longer exists.');
      continue;
    }
    const position = positions.find((item) => item.billId === billId && item.person === person);
    if (!position || position.original <= 0) {
      const message = 'This person does not owe you anything on that expense.';
      problems.add('NOTHING_TO_FORGIVE', id, message);
    }
  }
}
