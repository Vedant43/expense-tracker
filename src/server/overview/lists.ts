import type { Account, Category, Lists } from '../../shared/api.ts';
import type { Transaction } from '../database/connection.ts';
import { findEntries } from '../entries/queries.ts';
import { findLoans } from '../loans/queries.ts';
import { getPeople } from '../people/service.ts';
import { findUsuals } from './usuals.ts';

const MAX_SUGGESTIONS = 50;
/** Usuals come from recent habits, not from years ago. */
const EXPENSES_FOR_USUALS = 200;

export async function getLists(tx: Transaction): Promise<Lists> {
  const recentExpenses = await findEntries(tx, { type: 'expense' }, EXPENSES_FOR_USUALS);
  return {
    accounts: await getAccounts(tx),
    categories: await getCategories(tx),
    people: await getPeople(tx),
    loans: await findLoans(tx),
    usuals: findUsuals(recentExpenses.entries),
    suggestions: {
      descriptions: await getSuggestions(
        tx,
        `SELECT description AS value, happened_at FROM bills
         UNION ALL SELECT description, happened_at FROM money_in
         UNION ALL SELECT description, happened_at FROM transfers
         UNION ALL SELECT description, happened_at FROM treats_received
         UNION ALL SELECT description, happened_at FROM savings_moves`,
      ),
      places: await getSuggestions(
        tx,
        `SELECT place AS value, happened_at FROM bills
         UNION ALL SELECT place, happened_at FROM treats_received`,
      ),
      tags: await getSuggestions(
        tx,
        `SELECT t.name AS value, b.happened_at
           FROM tags t JOIN bill_tags bt ON bt.tag_id = t.id JOIN bills b ON b.id = bt.bill_id`,
      ),
      senders: await getSuggestions(tx, 'SELECT received_from AS value, happened_at FROM money_in'),
    },
  };
}

function getAccounts(tx: Transaction): Promise<Account[]> {
  return tx.query<Account>(
    'SELECT id, name, is_default AS "isDefault", archived FROM accounts ORDER BY position',
  );
}

/** "Other" always comes last. */
function getCategories(tx: Transaction): Promise<Category[]> {
  return tx.query<Category>(
    `SELECT c.id, c.kind, c.name, c.icon, c.archived,
            json_agg(
              json_build_object('id', s.id, 'name', s.name, 'icon', s.icon,
                                'isOther', s.is_other, 'archived', s.archived)
              ORDER BY s.is_other, s.position
            ) AS subcategories
       FROM categories c
       JOIN subcategories s ON s.category_id = c.id
      GROUP BY c.id
      ORDER BY c.kind, c.position`,
  );
}

/** `usesSql` lists every use of a text as (value, happened_at). */
async function getSuggestions(tx: Transaction, usesSql: string): Promise<string[]> {
  const rows = await tx.query<{ value: string }>(
    `SELECT value
       FROM (${usesSql}) uses
      WHERE value <> ''
      GROUP BY value
      ORDER BY max(happened_at) DESC
      LIMIT $1`,
    [MAX_SUGGESTIONS],
  );
  return rows.map((row) => row.value);
}
