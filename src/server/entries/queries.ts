import type {
  Entry,
  EntryList,
  EntryType,
  ExpenseEntry,
  SavingsEntry,
  SplitPart,
} from '../../shared/api.ts';
import type { Transaction } from '../database/connection.ts';

/**
 * Every entry in one shape, whichever table it is stored in.
 *
 * `split` stays empty when an expense is only mine. `more_details` is for expenses only,
 * and `more_words` holds what they can also be found by.
 */
const ALL_ENTRIES_SQL = `
  SELECT 'expense' AS type, b.id, b.version, b.happened_at, b.total AS amount,
         p.account_id, NULL::uuid AS to_account_id, l.subcategory_id,
         b.description, b.place, b.notes, '' AS received_from,
         coalesce((SELECT json_agg(person_id ORDER BY person_id)
                     FROM bill_companions WHERE bill_id = b.id), '[]') AS companions,
         (SELECT json_agg(json_build_object('person', coalesce(s.person_id::text, 'me'),
                                            'share', s.amount,
                                            'paid', coalesce(paid.amount, 0))
                          ORDER BY s.position)
            FROM bill_shares s
            LEFT JOIN bill_payments paid ON paid.bill_id = s.bill_id
                                        AND paid.person_id IS NOT DISTINCT FROM s.person_id
           WHERE s.bill_id = b.id
          HAVING count(*) > 1) AS split,
         NULL::uuid AS giver_id, NULL AS direction, NULL AS how, b.loan_id,
         json_build_object(
           'otherCategories',
           coalesce((SELECT json_agg(json_build_object('subcategoryId', subcategory_id,
                                                       'amount', amount) ORDER BY position)
                       FROM bill_lines WHERE bill_id = b.id AND position > 1), '[]'),
           'tags',
           coalesce((SELECT json_agg(t.name) FROM bill_tags bt JOIN tags t ON t.id = bt.tag_id
                      WHERE bt.bill_id = b.id), '[]'),
           'items',
           coalesce((SELECT json_agg(json_build_object('name', name, 'amount', amount,
                                                       'isAdjustment', is_adjustment)
                                     ORDER BY position)
                       FROM bill_items WHERE bill_id = b.id), '[]')
         ) AS more_details,
         concat_ws(' ',
           (SELECT string_agg(c.name || ' ' || s.name, ' ')
              FROM bill_lines other
              JOIN subcategories s ON s.id = other.subcategory_id
              JOIN categories c    ON c.id = s.category_id
             WHERE other.bill_id = b.id AND other.position > 1),
           (SELECT string_agg(t.name, ' ') FROM bill_tags bt JOIN tags t ON t.id = bt.tag_id
             WHERE bt.bill_id = b.id),
           (SELECT string_agg(name, ' ') FROM bill_items WHERE bill_id = b.id AND NOT is_adjustment)
         ) AS more_words
    FROM bills b
    JOIN bill_lines l    ON l.bill_id = b.id AND l.position = 1
    LEFT JOIN bill_payments p ON p.bill_id = b.id AND p.person_id IS NULL
  UNION ALL
  SELECT 'treat', id, version, happened_at, value,
         NULL, NULL, subcategory_id,
         description, place, notes, '', NULL, NULL, giver_id, NULL, NULL, NULL, NULL, ''
    FROM treats_received
  UNION ALL
  SELECT 'money_in', id, version, happened_at, amount,
         account_id, NULL, subcategory_id,
         description, '', notes, received_from, NULL, NULL, NULL, NULL, NULL, NULL, NULL, ''
    FROM money_in
  UNION ALL
  SELECT 'savings', id, version, happened_at, amount,
         account_id, to_account_id, subcategory_id,
         description, '', '', '', NULL, NULL, NULL, direction, how, NULL, NULL, ''
    FROM savings_moves
  UNION ALL
  SELECT 'transfer', id, version, happened_at, amount,
         from_account_id, to_account_id, NULL,
         description, '', '', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, ''
    FROM transfers`;

// A filter left as NULL matches everything.
const FIND_ENTRIES_SQL = `
  SELECT e.type, e.id, e.version, e.amount, e.account_id, e.to_account_id, e.subcategory_id,
         e.description, e.place, e.notes, e.received_from,
         e.companions, e.split, e.giver_id, e.direction, e.how, e.loan_id, e.more_details,
         to_char(e.happened_at, 'YYYY-MM-DD"T"HH24:MI:SS') AS happened_at
    FROM (${ALL_ENTRIES_SQL}) e
    LEFT JOIN subcategories s ON s.id = e.subcategory_id
    LEFT JOIN categories c    ON c.id = s.category_id
   WHERE ($1::text IS NULL OR e.type = $1)
     AND ($2::uuid IS NULL OR e.id = $2)
     AND ($3::date IS NULL OR (e.happened_at >= $3::date
                           AND e.happened_at < $3::date + interval '1 month'))
     AND ($8::date IS NULL OR e.happened_at::date = $8::date)
     AND ($4::text IS NULL OR position(lower($4) IN lower(
           concat_ws(' ', e.description, e.place, e.notes, e.received_from, c.name, s.name,
                          e.more_words))) > 0)
     AND ($6::text IS NULL OR lower(e.place) = lower($6))
     AND ($7::text IS NULL OR e.more_details::jsonb -> 'tags' ? $7)
   ORDER BY e.happened_at DESC, e.id
   LIMIT $5`;

interface EntryRow {
  type: EntryType;
  id: string;
  version: number;
  happened_at: string;
  amount: number | null;
  account_id: string | null;
  to_account_id: string | null;
  subcategory_id: string | null;
  description: string;
  place: string;
  notes: string;
  received_from: string;
  companions: string[] | null;
  split: SplitPart[] | null;
  giver_id: string | null;
  direction: SavingsEntry['direction'] | null;
  how: SavingsEntry['how'] | null;
  loan_id: string | null;
  more_details: Pick<ExpenseEntry, 'otherCategories' | 'tags' | 'items'> | null;
}

export interface EntryFilter {
  type?: EntryType;
  id?: string;
  /** "YYYY-MM" */
  month?: string;
  /** "YYYY-MM-DD" */
  day?: string;
  text?: string;
  place?: string;
  tag?: string;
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
    filter.place ?? null,
    filter.tag ?? null,
    filter.day ?? null,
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
    description: row.description,
  };
  switch (row.type) {
    case 'expense':
      return {
        ...base,
        type: 'expense',
        amount: row.amount!,
        accountId: row.account_id,
        subcategoryId: row.subcategory_id!,
        place: row.place,
        notes: row.notes,
        companions: row.companions ?? [],
        split: row.split,
        loanId: row.loan_id,
        ...row.more_details!,
        // Always in the same order, so the same tags count as the same entry.
        tags: row.more_details!.tags.sort(),
      };
    case 'treat':
      return {
        ...base,
        type: 'treat',
        amount: row.amount,
        giverId: row.giver_id!,
        subcategoryId: row.subcategory_id!,
        place: row.place,
        notes: row.notes,
      };
    case 'money_in':
      return {
        ...base,
        type: 'money_in',
        amount: row.amount!,
        accountId: row.account_id!,
        subcategoryId: row.subcategory_id!,
        receivedFrom: row.received_from,
        notes: row.notes,
      };
    case 'savings':
      return {
        ...base,
        type: 'savings',
        amount: row.amount!,
        direction: row.direction!,
        how: row.how!,
        subcategoryId: row.subcategory_id!,
        accountId: row.account_id!,
        toAccountId: row.to_account_id,
      };
    case 'transfer':
      return {
        ...base,
        type: 'transfer',
        amount: row.amount!,
        accountId: row.account_id!,
        toAccountId: row.to_account_id!,
      };
  }
}
