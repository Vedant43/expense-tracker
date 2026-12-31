import { isDeepStrictEqual } from 'node:util';
import type { Entry, EntryType } from '../../shared/api.ts';
import {
  isDuplicateKeyError,
  runAsUser,
  type Database,
  type Transaction,
} from '../database/connection.ts';
import { RequestError } from '../errors.ts';
import { lockPeople } from '../settlements/service.ts';
import { checkChoices, getPeopleOn } from './checkChoices.ts';
import { insertExpense, updateExpense } from './expenses.ts';
import { insertMoneyIn, updateMoneyIn } from './moneyIn.ts';
import { settleOverpaid, type OverpaymentDecision } from './overpaid.ts';
import { refuseBrokenRefunds, refuseSettled } from './protectPayments.ts';
import { findEntry } from './queries.ts';
import { insertSavings, updateSavings } from './savings.ts';
import { matchTags } from './tags.ts';
import { insertTransfer, updateTransfer } from './transfers.ts';
import { insertTreat, updateTreat } from './treats.ts';

const TABLES: Record<EntryType, string> = {
  expense: 'bills',
  treat: 'treats_received',
  money_in: 'money_in',
  savings: 'savings_moves',
  transfer: 'transfers',
};

const changedElsewhere = () =>
  new RequestError(409, 'CHANGED_ELSEWHERE', 'This entry was changed on another device.');

/** Creates or updates an entry. Sending the same save again changes nothing. */
export async function saveEntry(
  database: Database,
  userId: string,
  entry: Entry,
  decision: OverpaymentDecision,
): Promise<Entry> {
  const save = () =>
    runAsUser(database, userId, (tx) => saveInTransaction(tx, userId, entry, decision));
  try {
    return await save();
  } catch (error) {
    if (!isDuplicateKeyError(error)) throw error;
  }

  // The same new entry arrived twice at once and the other copy won. Now that it
  // is saved, trying again finds it.
  try {
    return await save();
  } catch (error) {
    if (!isDuplicateKeyError(error)) throw error;
    const message = 'This entry could not be saved. Start a new one.';
    throw new RequestError(409, 'ID_TAKEN', message);
  }
}

async function saveInTransaction(
  tx: Transaction,
  userId: string,
  sentEntry: Entry,
  decision: OverpaymentDecision,
): Promise<Entry> {
  const entry =
    sentEntry.type === 'expense'
      ? { ...sentEntry, tags: await matchTags(tx, sentEntry.tags) }
      : sentEntry;
  await lockEntry(tx, entry.type, entry.id);
  const savedEntry = await findEntry(tx, entry.type, entry.id);

  if (savedEntry) {
    if (hasSameContent(savedEntry, entry)) return savedEntry;
    if (savedEntry.version !== entry.version) throw changedElsewhere();
  } else if (entry.version > 0) {
    const message = 'This entry was deleted on another device.';
    throw new RequestError(404, 'DELETED_ELSEWHERE', message);
  }

  await checkChoices(tx, entry, savedEntry);
  if (savedEntry) {
    await lockPeople(tx, [...getPeopleOn(savedEntry), ...getPeopleOn(entry)]);
    await updateEntry(tx, userId, entry);
    if (entry.type === 'expense') {
      await refuseBrokenRefunds(tx, entry.id);
      await settleOverpaid(tx, userId, entry.id, decision);
    }
  } else await insertEntry(tx, userId, entry);
  return { ...entry, version: entry.version + 1 };
}

export async function deleteEntry(
  database: Database,
  userId: string,
  { type, id, version }: Pick<Entry, 'type' | 'id' | 'version'>,
): Promise<void> {
  await runAsUser(database, userId, async (tx) => {
    const savedVersion = await lockEntry(tx, type, id);
    if (savedVersion === undefined) return; // Already deleted, which is what was asked for.
    if (savedVersion !== version) throw changedElsewhere();
    if (type === 'expense') await refuseSettled(tx, id);
    await tx.query(`DELETE FROM ${TABLES[type]} WHERE id = $1`, [id]);
  });
}

/** Makes devices saving the same entry take turns. Returns its version, if it exists. */
async function lockEntry(
  tx: Transaction,
  type: EntryType,
  id: string,
): Promise<number | undefined> {
  const [row] = await tx.query<{ version: number }>(
    `SELECT version FROM ${TABLES[type]} WHERE id = $1 FOR UPDATE`,
    [id],
  );
  return row?.version;
}

function hasSameContent(first: Entry, second: Entry): boolean {
  return isDeepStrictEqual({ ...first, version: 0 }, { ...second, version: 0 });
}

function insertEntry(tx: Transaction, userId: string, entry: Entry): Promise<void> {
  switch (entry.type) {
    case 'expense':
      return insertExpense(tx, userId, entry);
    case 'treat':
      return insertTreat(tx, userId, entry);
    case 'money_in':
      return insertMoneyIn(tx, userId, entry);
    case 'savings':
      return insertSavings(tx, userId, entry);
    case 'transfer':
      return insertTransfer(tx, userId, entry);
  }
}

function updateEntry(tx: Transaction, userId: string, entry: Entry): Promise<void> {
  switch (entry.type) {
    case 'expense':
      return updateExpense(tx, userId, entry);
    case 'treat':
      return updateTreat(tx, entry);
    case 'money_in':
      return updateMoneyIn(tx, entry);
    case 'savings':
      return updateSavings(tx, entry);
    case 'transfer':
      return updateTransfer(tx, entry);
  }
}
