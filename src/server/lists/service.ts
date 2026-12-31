import type { CategoryKind } from '../../shared/api.ts';
import {
  isStillInUseError,
  runAsUser,
  type Database,
  type Transaction,
} from '../database/connection.ts';
import { notFound, RequestError } from '../errors.ts';

/** The lists managed in Settings. Each has a table of the same name. */
export const LIST_NAMES = ['accounts', 'categories', 'subcategories'] as const;
export type ListName = (typeof LIST_NAMES)[number];

export interface AccountToSave {
  id: string;
  name: string;
}
export interface CategoryToSave extends AccountToSave {
  kind: CategoryKind;
  icon: string | null;
}
export interface SubcategoryToSave extends AccountToSave {
  categoryId: string;
  icon: string | null;
}

/** Adds an account at the end, or renames it. The first one becomes the default. */
export async function saveAccount(
  database: Database,
  userId: string,
  { id, name }: AccountToSave,
): Promise<void> {
  await runAsUser(database, userId, async (tx) => {
    await refuseTakenName(tx, 'SELECT id, name FROM accounts', [], { id, name });
    await tx.query(
      `INSERT INTO accounts (user_id, id, name, position, is_default)
       SELECT $1, $2, $3, coalesce(max(position), 0) + 1, count(*) = 0 FROM accounts
       ON CONFLICT (id) DO UPDATE SET name = excluded.name`,
      [userId, id, name],
    );
  });
}

export async function setDefaultAccount(
  database: Database,
  userId: string,
  id: string,
): Promise<void> {
  await runAsUser(database, userId, async (tx) => {
    const [account] = await tx.query('SELECT 1 FROM accounts WHERE id = $1 AND NOT archived', [id]);
    if (!account) throw notFound();
    // In two steps, because there may never be two defaults, not even for a moment.
    await tx.query('UPDATE accounts SET is_default = false WHERE is_default');
    await tx.query('UPDATE accounts SET is_default = true WHERE id = $1', [id]);
  });
}

/** Adds a category with its "Other", or changes its name and icon. */
export async function saveCategory(
  database: Database,
  userId: string,
  { id, kind, name, icon }: CategoryToSave,
): Promise<void> {
  await runAsUser(database, userId, async (tx) => {
    const siblings = 'SELECT id, name FROM categories WHERE kind = $1::category_kind';
    await refuseTakenName(tx, siblings, [kind], { id, name });
    await tx.query(
      `INSERT INTO categories (user_id, id, kind, name, icon, position)
       SELECT $1, $2, $3::category_kind, $4, $5, coalesce(max(position), 0) + 1
         FROM categories WHERE kind = $3::category_kind
       ON CONFLICT (id) DO UPDATE SET name = excluded.name, icon = excluded.icon`,
      [userId, id, kind, name, icon],
    );
    await tx.query(
      `INSERT INTO subcategories (user_id, category_id, kind, name, position, is_other)
       SELECT $1, id, kind, 'Other', 1, true FROM categories c
        WHERE id = $2
          AND NOT EXISTS (SELECT 1 FROM subcategories WHERE category_id = c.id AND is_other)`,
      [userId, id],
    );
  });
}

/** Adds a subcategory at the end, or changes its name and icon. */
export async function saveSubcategory(
  database: Database,
  userId: string,
  { id, categoryId, name, icon }: SubcategoryToSave,
): Promise<void> {
  await runAsUser(database, userId, async (tx) => {
    const [category] = await tx.query<{ kind: string }>(
      'SELECT kind FROM categories WHERE id = $1',
      [categoryId],
    );
    if (!category) throw notFound();
    const siblings = 'SELECT id, name FROM subcategories WHERE category_id = $1';
    await refuseTakenName(tx, siblings, [categoryId], { id, name });
    await tx.query(
      `INSERT INTO subcategories (user_id, id, category_id, kind, name, icon, position)
       SELECT $1, $2, $3, $4::category_kind, $5, $6, coalesce(max(position), 0) + 1
         FROM subcategories WHERE category_id = $3
       ON CONFLICT (id) DO UPDATE SET name = excluded.name, icon = excluded.icon
         WHERE NOT subcategories.is_other`,
      [userId, id, categoryId, category.kind, name, icon],
    );
  });
}

/** Puts a list in the order of these ids. */
export async function reorder(
  database: Database,
  userId: string,
  list: ListName,
  ids: string[],
): Promise<void> {
  await runAsUser(database, userId, (tx) =>
    tx.query(
      `UPDATE ${list} SET position = chosen.position
         FROM unnest($1::uuid[]) WITH ORDINALITY AS chosen (id, position)
        WHERE ${list}.id = chosen.id`,
      [ids],
    ),
  );
}

/** Archived choices keep their history, but are not offered on new entries. */
export async function setArchived(
  database: Database,
  userId: string,
  list: ListName,
  { id, archived }: { id: string; archived: boolean },
): Promise<void> {
  await runAsUser(database, userId, async (tx) => {
    if (archived) await refuseNeeded(tx, list, id);
    await tx.query(`UPDATE ${list} SET archived = $2 WHERE id = $1`, [id, archived]);
  });
}

/** The database itself refuses to delete anything that a saved entry uses. */
export async function deleteFromList(
  database: Database,
  userId: string,
  list: ListName,
  id: string,
): Promise<void> {
  try {
    await runAsUser(database, userId, async (tx) => {
      await refuseNeeded(tx, list, id);
      if (list === 'categories') {
        await tx.query('DELETE FROM subcategories WHERE category_id = $1', [id]);
      }
      await tx.query(`DELETE FROM ${list} WHERE id = $1`, [id]);
    });
  } catch (error) {
    if (!isStillInUseError(error)) throw error;
    throw new RequestError(409, 'IN_USE', 'Saved entries use this. Archive it instead.');
  }
}

/** Some choices must always stay available. */
async function refuseNeeded(tx: Transaction, list: ListName, id: string): Promise<void> {
  const refuse = (message: string) => {
    throw new RequestError(409, 'NEEDED', message);
  };
  switch (list) {
    case 'accounts': {
      const [row] = await tx.query('SELECT 1 FROM accounts WHERE id = $1 AND is_default', [id]);
      if (row) refuse('This is your default account. Make another one the default first.');
      return;
    }
    case 'categories': {
      const [row] = await tx.query(
        `SELECT 1 FROM categories c
          WHERE id = $1 AND NOT archived
            AND NOT EXISTS (SELECT 1 FROM categories other
                             WHERE other.kind = c.kind AND other.id <> c.id AND NOT other.archived)`,
        [id],
      );
      if (row) refuse('This is the last one here. Add another one first.');
      return;
    }
    case 'subcategories': {
      const [row] = await tx.query('SELECT 1 FROM subcategories WHERE id = $1 AND is_other', [id]);
      if (row) refuse('"Other" always stays.');
    }
  }
}

/** `siblingsSql` selects the id and name of everything the name must differ from. */
async function refuseTakenName(
  tx: Transaction,
  siblingsSql: string,
  params: string[],
  { id, name }: AccountToSave,
): Promise<void> {
  const siblings = await tx.query<{ id: string; name: string }>(siblingsSql, params);
  const isTaken = siblings.some(
    (sibling) => sibling.id !== id && sibling.name.toLowerCase() === name.toLowerCase(),
  );
  if (!isTaken) return;
  throw new RequestError(409, 'NAME_TAKEN', `${name} is already in this list.`, 'name');
}
