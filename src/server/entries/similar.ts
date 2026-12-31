import type { Entry } from '../../shared/api.ts';
import type { Transaction } from '../database/connection.ts';
import { findEntries } from './queries.ts';

const ENTRIES_IN_A_DAY = 200;

/**
 * Finds an entry that says nearly the same: same day, amount and choices.
 * It only gives a hint. The entry's own id is what prevents saving it twice.
 */
export async function findSimilarEntry(tx: Transaction, entry: Entry): Promise<Entry | null> {
  const filter = { type: entry.type, day: entry.happenedAt.slice(0, 10) };
  const { entries } = await findEntries(tx, filter, ENTRIES_IN_A_DAY);
  return entries.find((saved) => saved.id !== entry.id && isSimilar(saved, entry)) ?? null;
}

function isSimilar(first: Entry, second: Entry): boolean {
  const firstTexts = getTexts(first);
  const secondTexts = getTexts(second);
  return (
    getMainFacts(first) === getMainFacts(second) &&
    firstTexts.every((text, index) => canBeTheSame(text, secondTexts[index]!))
  );
}

/** A text left empty in one of them does not make them different. */
function canBeTheSame(first: string, second: string): boolean {
  return !first || !second || first.toLowerCase() === second.toLowerCase();
}

function getMainFacts(entry: Entry): string {
  switch (entry.type) {
    case 'expense':
    case 'money_in':
      return [entry.amount, entry.subcategoryId].join();
    case 'treat':
      return [entry.amount, entry.subcategoryId, entry.giverId].join();
    case 'savings':
      return [entry.amount, entry.subcategoryId, entry.direction].join();
    case 'transfer':
      return [entry.amount, entry.accountId, entry.toAccountId].join();
  }
}

function getTexts(entry: Entry): string[] {
  switch (entry.type) {
    case 'expense':
    case 'treat':
      return [entry.description, entry.place];
    case 'money_in':
      return [entry.description, entry.receivedFrom];
    case 'savings':
    case 'transfer':
      return [entry.description];
  }
}
