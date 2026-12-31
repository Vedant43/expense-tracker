import { afterAll, beforeAll } from 'vitest';
import { createApp } from '../../src/server/app.ts';
import type { Database } from '../../src/server/database/connection.ts';
import { migrate } from '../../src/server/database/migrate.ts';
import type { EntryList } from '../../src/shared/api.ts';
import { SignedInUser } from './signedInUser.ts';
import { openTestDatabase } from './testDatabase.ts';

/** Prepares a database and a signed-in user for the tests in one file. */
export function useSignedInUser(): () => SignedInUser {
  let database: Database;
  let user: SignedInUser;

  beforeAll(async () => {
    database = await openTestDatabase();
    await migrate(database);
    user = await SignedInUser.create(createApp({ database }), database, 'vedant');
  }, 30_000);
  afterAll(() => database.close());

  return () => user;
}

export async function findSavedEntries(user: SignedInUser, text: string) {
  const response = await user.request('GET', `/api/entries?text=${encodeURIComponent(text)}`);
  return ((await response.json()) as EntryList).entries;
}
