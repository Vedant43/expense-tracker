import { checkLedger } from '../../money/index.ts';
import type { Transaction } from '../database/connection.ts';
import { RequestError } from '../errors.ts';
import { loadLedger } from '../overview/ledger.ts';

/** An edit must leave the refunds of an expense possible, such as not larger than its price. */
export async function refuseBrokenRefunds(tx: Transaction, billId: string): Promise<void> {
  const { ledger } = await loadLedger(tx);
  const refundIds = ledger.refunds.filter((refund) => refund.billId === billId).map(({ id }) => id);
  if (refundIds.length === 0) return;

  const problem = checkLedger(ledger, '9999-12-31').find(
    ({ id }) => id === billId || refundIds.includes(id),
  );
  if (problem) throw new RequestError(409, 'BAD_REFUND', problem.message, 'amount');
}

/** An expense cannot disappear from under its refunds, or the payments made for it. */
export async function refuseSettled(tx: Transaction, billId: string): Promise<void> {
  const [refunded] = await tx.query('SELECT 1 FROM refunds WHERE bill_id = $1 LIMIT 1', [billId]);
  if (refunded) {
    throw new RequestError(409, 'REFUNDED', 'This expense has a refund. Delete the refund first.');
  }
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
