import type { Settlement } from '../../shared/api.ts';
import type { Transaction } from '../database/connection.ts';

/** Builds each settlement as JSON, in exactly the shape the app exchanges. */
const ALL_SETTLEMENTS_SQL = `
  SELECT s.happened_at, s.id, json_build_object(
           'type', 'payment', 'id', s.id, 'happenedAt', ${toLocalTime('s')},
           'personId', s.person_id, 'direction', s.direction, 'accountId', s.account_id,
           'amount', s.amount,
           'allocations', coalesce(
             (SELECT json_agg(json_build_object(
                       'kind', CASE WHEN a.bill_id IS NULL THEN 'credit' ELSE 'bill' END,
                       'id', coalesce(a.bill_id, a.credit_settlement_id),
                       'amount', a.amount) ORDER BY a.position)
                FROM settlement_allocations a WHERE a.settlement_id = s.id), '[]')
         ) AS settlement
    FROM settlements s
  UNION ALL
  SELECT o.happened_at, o.id, json_build_object(
           'type', 'set_off', 'id', o.id, 'happenedAt', ${toLocalTime('o')},
           'personId', o.person_id,
           'theyOweMe', ${offsetBills('they_owe_me')},
           'iOweThem', ${offsetBills('i_owe_them')})
    FROM offsets o
  UNION ALL
  SELECT f.happened_at, f.id, json_build_object(
           'type', 'forgiveness', 'id', f.id, 'happenedAt', ${toLocalTime('f')},
           'personId', f.person_id, 'billId', f.bill_id, 'amount', f.amount)
    FROM forgiven_debts f`;

function toLocalTime(table: string): string {
  return `to_char(${table}.happened_at, 'YYYY-MM-DD"T"HH24:MI:SS')`;
}

function offsetBills(side: 'they_owe_me' | 'i_owe_them'): string {
  return `(SELECT json_agg(json_build_object('billId', b.bill_id, 'amount', b.amount))
             FROM offset_bills b WHERE b.offset_id = o.id AND b.side = '${side}')`;
}

/** Newest first. */
export async function findSettlements(tx: Transaction): Promise<Settlement[]> {
  const rows = await tx.query<{ settlement: Settlement }>(
    `SELECT settlement FROM (${ALL_SETTLEMENTS_SQL}) every ORDER BY happened_at DESC, id`,
  );
  return rows.map((row) => row.settlement);
}
