import { overpayments } from '../../money/index.ts';
import type { Transaction } from '../database/connection.ts';
import { RequestError } from '../errors.ts';
import { loadLedger } from '../overview/ledger.ts';

/** Refuses an edit that leaves somebody having settled more than the bill now says. */
export async function refuseOverpaid(tx: Transaction, billId: string): Promise<void> {
  const { ledger } = await loadLedger(tx);
  if (!overpayments(ledger).some((overpayment) => overpayment.billId === billId)) return;
  const message =
    'More than this is already settled on this expense. Delete the payment on the page of ' +
    'that person first, then record it again.';
  throw new RequestError(409, 'OVERPAID', message, 'split');
}

/** An expense cannot disappear from under the payments made for it. */
export async function refuseSettled(tx: Transaction, billId: string): Promise<void> {
  const [settled] = await tx.query(
    `SELECT 1 FROM settlement_allocations WHERE bill_id = $1
     UNION ALL SELECT 1 FROM offset_bills WHERE bill_id = $1
     UNION ALL SELECT 1 FROM forgiven_debts WHERE bill_id = $1`,
    [billId],
  );
  if (!settled) return;
  const message =
    'Part of this expense is settled. Delete that payment on the page of that person first.';
  throw new RequestError(409, 'SETTLED', message);
}
