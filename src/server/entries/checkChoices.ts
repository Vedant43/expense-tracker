import type { CategoryKind, Entry } from '../../shared/api.ts';
import type { Transaction } from '../database/connection.ts';
import { ME } from '../../money/index.ts';
import { RequestError } from '../errors.ts';

/**
 * Checks that the chosen accounts, people, loan and subcategory still exist. Archived ones are
 * accepted only when the saved entry already uses them.
 */
export async function checkChoices(
  tx: Transaction,
  entry: Entry,
  savedEntry: Entry | undefined,
): Promise<void> {
  if (entry.type !== 'treat' && entry.accountId) {
    await checkAccount(tx, 'accountId', entry.accountId, savedEntry);
  }
  await checkPeople(tx, entry, savedEntry);
  if (entry.type === 'expense' && entry.loanId) {
    await checkLoan(tx, entry.loanId, savedEntry);
  }
  if (entry.type === 'expense') {
    for (const { subcategoryId } of entry.otherCategories) {
      await checkSubcategory(tx, 'expense', subcategoryId, 'otherCategories', savedEntry);
    }
  }
  if ('toAccountId' in entry && entry.toAccountId) {
    await checkAccount(tx, 'toAccountId', entry.toAccountId, savedEntry);
  }
  if (entry.type !== 'transfer') {
    const kind = entry.type === 'treat' ? 'expense' : entry.type;
    await checkSubcategory(tx, kind, entry.subcategoryId, 'subcategoryId', savedEntry);
  }
}

function alreadyUses(savedEntry: Entry | undefined, id: string): boolean {
  if (!savedEntry) return false;
  if (Object.values(savedEntry).includes(id)) return true;
  return (
    savedEntry.type === 'expense' &&
    savedEntry.otherCategories.some(({ subcategoryId }) => subcategoryId === id)
  );
}

/** Everyone on the entry except me. */
export function getPeopleOn(entry: Entry | undefined): string[] {
  if (entry?.type === 'treat') return [entry.giverId];
  if (entry?.type !== 'expense') return [];
  const splitPeople = entry.split?.map(({ person }) => person) ?? [];
  return [...entry.companions, ...splitPeople.filter((person) => person !== ME)];
}

async function checkPeople(
  tx: Transaction,
  entry: Entry,
  savedEntry: Entry | undefined,
): Promise<void> {
  const people = getPeopleOn(entry);
  if (people.length === 0) return;

  const alreadyThere = getPeopleOn(savedEntry);
  const available = await tx.query<{ id: string }>(
    'SELECT id FROM people WHERE id = ANY ($1::uuid[]) AND (NOT archived OR id = ANY ($2::uuid[]))',
    [people, alreadyThere],
  );
  if (available.length < people.length) {
    const message = 'Somebody on this entry is no longer in your list of people.';
    throw new RequestError(400, 'BAD_PERSON', message, 'people');
  }
}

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

async function checkLoan(
  tx: Transaction,
  loanId: string,
  savedEntry: Entry | undefined,
): Promise<void> {
  const [loan] = await tx.query<{ archived: boolean }>('SELECT archived FROM loans WHERE id = $1', [
    loanId,
  ]);
  if (!loan || (loan.archived && !alreadyUses(savedEntry, loanId))) {
    throw new RequestError(400, 'BAD_LOAN', 'This loan is no longer available.', 'loanId');
  }
}

async function checkSubcategory(
  tx: Transaction,
  kind: CategoryKind,
  subcategoryId: string,
  field: 'subcategoryId' | 'otherCategories',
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
    throw new RequestError(400, 'BAD_SUBCATEGORY', message, field);
  }
}
