import type { Entry } from '../../shared/api.ts';
import type { Transaction } from '../database/connection.ts';
import { RequestError } from '../errors.ts';

/**
 * Checks that the chosen accounts and subcategory still exist. Archived ones are
 * accepted only when the saved entry already uses them.
 */
export async function checkChoices(
  tx: Transaction,
  entry: Entry,
  savedEntry: Entry | undefined,
): Promise<void> {
  await checkAccount(tx, 'accountId', entry.accountId, savedEntry);
  if (entry.type === 'transfer') {
    await checkAccount(tx, 'toAccountId', entry.toAccountId, savedEntry);
  } else {
    await checkSubcategory(tx, entry.type, entry.subcategoryId, savedEntry);
  }
}

const alreadyUses = (savedEntry: Entry | undefined, id: string) =>
  savedEntry !== undefined && Object.values(savedEntry).includes(id);

async function checkAccount(
  tx: Transaction,
  field: 'accountId' | 'toAccountId',
  accountId: string,
  savedEntry: Entry | undefined,
): Promise<void> {
  const [account] = await tx.query<{ archived: boolean }>(
    'SELECT archived FROM accounts WHERE id = $1',
    [accountId],
  );
  if (!account || (account.archived && !alreadyUses(savedEntry, accountId))) {
    throw new RequestError(400, 'BAD_ACCOUNT', 'This account is no longer available.', field);
  }
}

async function checkSubcategory(
  tx: Transaction,
  kind: 'expense' | 'money_in',
  subcategoryId: string,
  savedEntry: Entry | undefined,
): Promise<void> {
  const [subcategory] = await tx.query<{ archived: boolean }>(
    `SELECT s.archived OR c.archived AS archived
       FROM subcategories s
       JOIN categories c ON c.id = s.category_id
      WHERE s.id = $1 AND s.kind::text = $2`,
    [subcategoryId, kind],
  );
  if (!subcategory || (subcategory.archived && !alreadyUses(savedEntry, subcategoryId))) {
    const message = 'This subcategory is no longer available.';
    throw new RequestError(400, 'BAD_SUBCATEGORY', message, 'subcategoryId');
  }
}
