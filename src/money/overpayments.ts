import { billPositions } from './debts.ts';
import {
  MoneyError,
  type Allocation,
  type Ledger,
  type PersonId,
  type Settlement,
} from './types.ts';

/** More has been settled on a bill than is now owed. The owner must choose what happens. */
export interface Overpayment {
  billId: string;
  person: PersonId;
  amount: number;
  /** Who paid too much. */
  paidBy: 'them' | 'me';
}

export function overpayments(ledger: Ledger): Overpayment[] {
  return billPositions(ledger).flatMap(({ billId, person, original, closed }): Overpayment[] => {
    const theirs = closed - Math.max(original, 0);
    const mine = Math.min(original, 0) - closed;
    if (theirs > 0) return [{ billId, person, amount: theirs, paidBy: 'them' }];
    if (mine > 0) return [{ billId, person, amount: mine, paidBy: 'me' }];
    return [];
  });
}

export type Resolution =
  /** Whoever received the money still owes it back. */
  | { kind: 'credit' }
  /** The money has already been handed back. `ids` name the new payment records. */
  | { kind: 'returned'; date: string; accountId: string; ids: string[] }
  /** Use it for another open bill with the same person. */
  | { kind: 'move'; toBillId: string };

/**
 * Applies the owner's choice. The original payments always keep their amount,
 * date and account; only what they are allocated to changes.
 */
export function resolveOverpayment(ledger: Ledger, over: Overpayment, choice: Resolution): Ledger {
  const direction = over.paidBy === 'them' ? 'received' : 'paid';

  if (choice.kind === 'move') {
    const target = billPositions(ledger).find(
      (p) => p.billId === choice.toBillId && p.person === over.person,
    );
    const open = target ? (over.paidBy === 'them' ? target.outstanding : -target.outstanding) : 0;
    if (choice.toBillId === over.billId || open < over.amount) {
      throw new MoneyError(
        'NOT_ENOUGH_OPEN',
        `That expense has only ₹${Math.max(open, 0)} open, so it cannot take ₹${over.amount}.`,
      );
    }
  }

  let left = over.amount;
  const freed: { settlement: Settlement; amount: number }[] = [];
  const settlements = [...ledger.settlements];
  // Free the newest payments first, so the oldest stay on the bill they were made for.
  const newestFirst = settlements
    .map((settlement, index) => ({ settlement, index }))
    .filter(
      ({ settlement }) => settlement.person === over.person && settlement.direction === direction,
    )
    .sort((a, b) => b.settlement.date.localeCompare(a.settlement.date) || b.index - a.index);

  for (const { settlement, index } of newestFirst) {
    let taken = 0;
    const allocations: Allocation[] = [];
    for (const allocation of settlement.allocations) {
      const matches = allocation.target.kind === 'bill' && allocation.target.billId === over.billId;
      const take = matches ? Math.min(left, allocation.amount) : 0;
      taken += take;
      left -= take;
      if (allocation.amount > take)
        allocations.push({ ...allocation, amount: allocation.amount - take });
    }
    if (taken === 0) continue;
    if (choice.kind === 'move')
      allocations.push({ target: { kind: 'bill', billId: choice.toBillId }, amount: taken });
    settlements[index] = { ...settlement, allocations };
    freed.push({ settlement, amount: taken });
  }
  if (left > 0) {
    throw new MoneyError(
      'UNDO_FORGIVE_OR_OFFSET',
      'Part of this debt was closed by forgiving or offsetting it. Undo that first.',
    );
  }

  if (choice.kind === 'returned') {
    if (choice.ids.length < freed.length)
      throw new MoneyError('IDS_REQUIRED', `${freed.length} new payment ids are needed.`);
    freed.forEach(({ settlement, amount }, i) =>
      settlements.push({
        id: choice.ids[i]!,
        date: choice.date,
        person: over.person,
        direction: direction === 'received' ? 'paid' : 'received',
        amount,
        accountId: choice.accountId,
        allocations: [{ target: { kind: 'credit', settlementId: settlement.id }, amount }],
      }),
    );
  }
  return { ...ledger, settlements };
}

/** What else is linked to a bill, to show before it is deleted. */
export function deletionImpact(ledger: Ledger, billId: string) {
  return {
    refunds: ledger.refunds.filter((r) => r.billId === billId),
    settlements: ledger.settlements.filter((s) =>
      s.allocations.some((a) => a.target.kind === 'bill' && a.target.billId === billId),
    ),
    offsets: ledger.offsets.filter((o) =>
      [...o.theyOweMe, ...o.iOweThem].some((p) => p.billId === billId),
    ),
    forgiven: ledger.forgiven.filter((f) => f.billId === billId),
  };
}

/**
 * Deletes a bill and, once confirmed, its refunds and forgiveness. Repayments are
 * never deleted: `resolutions` says what happens to each person's money.
 */
export function deleteBill(
  ledger: Ledger,
  billId: string,
  options: { confirmLinked: boolean; resolutions: Map<PersonId, Resolution> },
): Ledger {
  const impact = deletionImpact(ledger, billId);
  if (impact.offsets.length > 0)
    throw new MoneyError(
      'UNDO_OFFSET',
      'This expense was offset against another. Undo that first.',
    );
  if (impact.refunds.length + impact.forgiven.length > 0 && !options.confirmLinked) {
    throw new MoneyError(
      'CONFIRM_LINKED',
      'Deleting this expense also removes its refunds and forgiven amounts.',
    );
  }

  let next: Ledger = {
    ...ledger,
    bills: ledger.bills.filter((b) => b.id !== billId),
    refunds: ledger.refunds.filter((r) => r.billId !== billId),
    forgiven: ledger.forgiven.filter((f) => f.billId !== billId),
  };
  // With the bill gone nothing is owed on it, so every repayment is an overpayment.
  for (const over of overpayments(next).filter((o) => o.billId === billId)) {
    const choice = options.resolutions.get(over.person);
    if (!choice)
      throw new MoneyError(
        'RESOLUTION_REQUIRED',
        `Choose what happens to the ₹${over.amount} already repaid.`,
      );
    next = resolveOverpayment(next, over, choice);
  }
  return next;
}
