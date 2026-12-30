import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  isDuplicateKeyError,
  runAsUser,
  type Database,
} from '../../src/server/database/connection.ts';
import { migrate } from '../../src/server/database/migrate.ts';
import { openTestDatabase } from '../support/testDatabase.ts';

let database: Database;

beforeAll(async () => {
  database = await openTestDatabase();
}, 30_000);
afterAll(() => database.close());

const addUser = (username: string) =>
  database.transaction(async (tx) => {
    const [user] = await tx.query<{ id: string }>(
      "INSERT INTO users (username, password_hash) VALUES ($1, 'hash') RETURNING id",
      [username],
    );
    await tx.query('INSERT INTO people (user_id, name) VALUES ($1, $2)', [user!.id, username]);
    return user!.id;
  });

describe('migrate', () => {
  it('runs every file once, in order', async () => {
    expect(await migrate(database)).toEqual([
      '001_tables.sql',
      '002_guards.sql',
      '003_default_lists.sql',
    ]);
    expect(await migrate(database)).toEqual([]);
  }, 30_000);
});

describe('transactions', () => {
  it('save nothing when any part fails', async () => {
    const failing = database.transaction(async (tx) => {
      await tx.query("INSERT INTO users (username, password_hash) VALUES ('temporary', 'hash')");
      throw new Error('something went wrong');
    });
    await expect(failing).rejects.toThrow('something went wrong');
    const users = await database.transaction((tx) => tx.query('SELECT 1 FROM users'));
    expect(users).toEqual([]);
  });

  it('show each user only their own rows', async () => {
    const [first, second] = [await addUser('first'), await addUser('second')];
    const visibleTo = (userId: string) =>
      runAsUser(database, userId, (tx) => tx.query('SELECT name FROM people'));
    expect(await visibleTo(first)).toEqual([{ name: 'first' }]);
    expect(await visibleTo(second)).toEqual([{ name: 'second' }]);
  });

  it('report duplicate keys', async () => {
    await addUser('same');
    const error: unknown = await addUser('same').catch((reason: unknown) => reason);
    expect(isDuplicateKeyError(error)).toBe(true);
    expect(isDuplicateKeyError(new Error('other'))).toBe(false);
  });
});
