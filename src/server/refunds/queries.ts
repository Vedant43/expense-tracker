import type { Refund } from '../../shared/api.ts';
import type { Transaction } from '../database/connection.ts';

/** Oldest first. Leave out the bill to get every refund. */
export async function findRefunds(tx: Transaction, billId?: string): Promise<Refund[]> {
  const rows = await tx.query<{ refund: Refund }>(
    `SELECT json_build_object(
              'id', r.id, 'billId', r.bill_id,
              'happenedAt', to_char(r.happened_at, 'YYYY-MM-DD"T"HH24:MI:SS'),
              'amount', r.amount, 'accountId', r.account_id,
              'receivedBy', coalesce(r.received_by::text, 'me'),
              'shareReductions',
              (SELECT json_agg(json_build_object('person', coalesce(s.person_id::text, 'me'),
                                                 'amount', s.amount))
                 FROM refund_shares s WHERE s.refund_id = r.id)
            ) AS refund
       FROM refunds r
      WHERE $1::uuid IS NULL OR r.bill_id = $1
      ORDER BY r.happened_at, r.id`,
    [billId ?? null],
  );
  return rows.map((row) => row.refund);
}
