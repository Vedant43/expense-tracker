import type { Entry, EntryList, EntryType } from '../../shared/api.ts';
import type { Transaction } from '../database/connection.ts';

/**
 * Every entry in one shape, whichever table it is stored in.
 *
 * Each expense has one category and one payer for now. Splits come with People.
 */
const ALL_ENTRIES_SQL = `
  SELECT 'expense' AS type, b.id, b.version, b.happened_at, b.total AS amount,
         p.account_id, NULL::uuid AS to_account_id, l.subcategory_id,
         b.description, b.place, b.notes, '' AS received_from
    FROM bills b
    JOIN bill_lines l    ON l.bill_id = b.id AND l.position = 1
    JOIN bill_payments p ON p.bill_id = b.id AND p.position = 1
  UNION ALL
  SELECT 'money_in', id, version, happened_at, amount,
         account_id, NULL, subcategory_id,
         description, '', notes, received_from
    FROM money_in
  UNION ALL
  SELECT 'transfer', id, version, happened_at, amount,
         from_account_id, to_account_id, NULL,
         description, '', '', ''
    FROM transfers`;

// A filter left as NULL matches everything.
const FIND_ENTRIES_SQL = `
  SELECT e.type, e.id, e.version, e.amount, e.account_id, e.to_account_id, e.subcategory_id,
         e.description, e.place, e.notes, e.received_from,
         to_char(e.happened_at, 'YYYY-MM-DD"T"HH24:MI:SS') AS happened_at
    FROM (${ALL_ENTRIES_SQL}) e
    LEFT JOIN subcategories s ON s.id = e.subcategory_id
    LEFT JOIN categories c    ON c.id = s.category_id
   WHERE ($1::text IS NULL OR e.type = $1)
     AND ($2::uuid IS NULL OR e.id = $2)
     AND ($3::date IS NULL OR (e.happened_at >= $3::date
                           AND e.happened_at < $3::date + interval '1 month'))
     AND ($4::text IS NULL OR position(lower($4) IN lower(
           concat_ws(' ', e.description, e.place, e.notes, e.received_from, c.name, s.name))) > 0)
   ORDER BY e.happened_at DESC, e.id
   LIMIT $5`;

interface EntryRow {
  type: EntryType;
  id: string;
  version: number;
  happened_at: string;
  amount: number;
  account_id: string;
  to_account_id: string | null;
  subcategory_id: string | null;
  description: string;
  place: string;
  notes: string;
  received_from: string;
}

export interface EntryFilter {
  type?: EntryType;
  id?: string;
  /** "YYYY-MM" */
  month?: string;
  text?: string;
}

const DEFAULT_LIMIT = 200;

/** Newest first. */
export async function findEntries(
  tx: Transaction,
  filter: EntryFilter = {},
  limit = DEFAULT_LIMIT,
): Promise<EntryList> {
  const rows = await tx.query<EntryRow>(FIND_ENTRIES_SQL, [
    filter.type ?? null,
    filter.id ?? null,
    filter.month ? `${filter.month}-01` : null,
    filter.text ?? null,
    limit + 1, // One extra row shows whether there are more.
  ]);
  return { entries: rows.slice(0, limit).map(toEntry), hasMore: rows.length > limit };
}

export async function findEntry(
  tx: Transaction,
  type: EntryType,
  id: string,
): Promise<Entry | undefined> {
  const { entries } = await findEntries(tx, { type, id }, 1);
  return entries[0];
}

function toEntry(row: EntryRow): Entry {
  const base = {
    id: row.id,
    version: row.version,
    happenedAt: row.happened_at,
    amount: row.amount,
    accountId: row.account_id,
    description: row.description,
  };
  switch (row.type) {
    case 'expense':
      return {
        ...base,
        type: 'expense',
        subcategoryId: row.subcategory_id!,
        place: row.place,
        notes: row.notes,
      };
    case 'money_in':
      return {
        ...base,
        type: 'money_in',
        subcategoryId: row.subcategory_id!,
        receivedFrom: row.received_from,
        notes: row.notes,
      };
    case 'transfer':
      return { ...base, type: 'transfer', toAccountId: row.to_account_id! };
  }
}
