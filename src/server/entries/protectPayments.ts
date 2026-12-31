import type { Transaction } from '../database/connection.ts';
import { RequestError } from '../errors.ts';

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
