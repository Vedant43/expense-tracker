import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/server/app.ts';
import type { Database } from '../../src/server/database/connection.ts';
import { migrate } from '../../src/server/database/migrate.ts';
import type { EntryList, ExpenseEntry } from '../../src/shared/api.ts';
import { SignedInUser } from '../support/signedInUser.ts';
import { TestClient } from '../support/testClient.ts';
import { openTestDatabase } from '../support/testDatabase.ts';

let database: Database;
let me: SignedInUser;
let stranger: SignedInUser;

beforeAll(async () => {
  database = await openTestDatabase();
  await migrate(database);
  const app = createApp({ database });
  me = await SignedInUser.create(app, database, 'me');
  stranger = await SignedInUser.create(app, database, 'stranger');
}, 30_000);
afterAll(() => database.close());

const pathOf = (entry: ExpenseEntry) => `/api/entries/expense/${entry.id}`;
const setCashArchived = (archived: boolean) =>
  database.transaction((tx) =>
    tx.query('UPDATE accounts SET archived = $1 WHERE id = $2', [archived, me.idOf('Cash')]),
  );

describe('saving', () => {
  it('returns exactly what was entered', async () => {
    const coffee = me.coffee({ description: 'Filter ☕', place: 'Café', notes: 'two\nlines' });
    for (const entry of [coffee, me.salary({ receivedFrom: 'Work' }), me.cashWithdrawal()]) {
      const saved = { ...entry, version: 1 };
      expect(await me.save(entry)).toEqual(saved);
      expect(await me.get(`/api/entries/${entry.type}/${entry.id}`)).toEqual(saved);
    }
  });

  it('creates one entry however many times the same save arrives', async () => {
    const coffee = me.coffee({ description: 'double tap' });
    const saves = await Promise.all([1, 2, 3, 4].map(() => me.save(coffee)));
    expect(saves.map((entry) => entry.version)).toEqual([1, 1, 1, 1]);
    const found = await me.get<EntryList>('/api/entries?text=double%20tap');
    expect(found.entries).toHaveLength(1);
  });

  it.each<[string, Record<string, unknown>, string]>([
    ['paise', { amount: 17.7 }, 'amount'],
    ['zero', { amount: 0 }, 'amount'],
    ['text as an amount', { amount: '30' }, 'amount'],
    ['no subcategory', { subcategoryId: '' }, 'subcategoryId'],
    ['no account', { accountId: '' }, 'accountId'],
    ['an impossible date', { happenedAt: '2026-02-30T10:00:00' }, 'happenedAt'],
    ['a future date', { happenedAt: '2999-01-01T10:00:00' }, 'happenedAt'],
  ])('rejects %s and names the field', async (_name, changes, field) => {
    const invalid = { ...me.coffee(), ...changes };
    const problem = await me.getProblem('PUT', '/api/entries', invalid);
    expect(problem).toMatchObject({ status: 400, field });
  });

  it('rejects a Money In subcategory on an expense', async () => {
    const entry = me.coffee({ subcategoryId: me.idOf('money_in:Salary') });
    const problem = await me.getProblem('PUT', '/api/entries', entry);
    expect(problem).toMatchObject({ code: 'BAD_SUBCATEGORY' });
  });

  it('rejects a transfer to the same account', async () => {
    const entry = me.cashWithdrawal({ toAccountId: me.idOf('SBI') });
    const problem = await me.getProblem('PUT', '/api/entries', entry);
    expect(problem).toMatchObject({ field: 'toAccountId' });
  });

  it('keeps an archived account on old entries, but not on new ones', async () => {
    const accountId = me.idOf('Cash');
    const oldEntry = await me.save(me.coffee({ accountId }));
    await setCashArchived(true);
    expect((await me.save({ ...oldEntry, amount: 35 })).version).toBe(2);
    const problem = await me.getProblem('PUT', '/api/entries', me.coffee({ accountId }));
    expect(problem).toMatchObject({ code: 'BAD_ACCOUNT' });
    await setCashArchived(false);
  });
});

describe('the same entry on two devices', () => {
  it('shows a conflict instead of overwriting', async () => {
    const original = await me.save(me.coffee());
    const phoneEdit = { ...original, amount: 40 };
    const laptopEdit = { ...original, amount: 50 };

    expect((await me.save(phoneEdit)).version).toBe(2);
    // The phone sends the same save again because it never got the reply.
    expect((await me.save(phoneEdit)).version).toBe(2);

    const conflict = { status: 409, code: 'CHANGED_ELSEWHERE' };
    expect(await me.getProblem('PUT', '/api/entries', laptopEdit)).toMatchObject(conflict);
    expect(await me.getProblem('DELETE', `${pathOf(original)}?version=1`)).toMatchObject(conflict);
  });

  it('says when the entry was deleted', async () => {
    const entry = await me.save(me.coffee());
    const deletion = `${pathOf(entry)}?version=1`;
    expect((await me.request('DELETE', deletion)).status).toBe(204);
    expect((await me.request('DELETE', deletion)).status).toBe(204);
    const problem = await me.getProblem('PUT', '/api/entries', { ...entry, amount: 40 });
    expect(problem).toMatchObject({ status: 404, code: 'DELETED_ELSEWHERE' });
  });
});

/** Acceptance check 8 in PRODUCT.md. */
describe('another signed-in user', () => {
  it('cannot see, change or delete my entry, even with its id', async () => {
    const mine = await me.save(me.coffee({ description: 'private' }));
    expect(await stranger.getProblem('GET', pathOf(mine))).toMatchObject({ status: 404 });
    expect((await stranger.get<EntryList>('/api/entries')).entries).toEqual([]);

    const edit = stranger.coffee({ id: mine.id, version: 1 });
    expect(await stranger.getProblem('PUT', '/api/entries', edit)).toMatchObject({ status: 404 });
    const copy = stranger.coffee({ id: mine.id });
    const problem = await stranger.getProblem('PUT', '/api/entries', copy);
    expect(problem).toMatchObject({ code: 'ID_TAKEN' });

    await stranger.request('DELETE', `${pathOf(mine)}?version=1`);
    expect(await me.get(pathOf(mine))).toEqual(mine);
  });

  it('cannot use my account or subcategory', async () => {
    const withMyAccount = stranger.coffee({ accountId: me.idOf('SBI') });
    const accountProblem = await stranger.getProblem('PUT', '/api/entries', withMyAccount);
    expect(accountProblem).toMatchObject({ code: 'BAD_ACCOUNT' });

    const withMySubcategory = stranger.coffee({ subcategoryId: me.idOf('expense:Coffee') });
    const categoryProblem = await stranger.getProblem('PUT', '/api/entries', withMySubcategory);
    expect(categoryProblem).toMatchObject({ code: 'BAD_SUBCATEGORY' });
  });
});

describe('finding entries', () => {
  const typesFound = async (query: string) => {
    const { entries } = await me.get<EntryList>(`/api/entries?${query}`);
    return entries.map((entry) => entry.type);
  };

  it('filters by month, type and text', async () => {
    await me.save(me.salary({ happenedAt: '2025-03-31T23:59:59', receivedFrom: 'Acme' }));
    await me.save(me.cashWithdrawal({ happenedAt: '2025-03-01T00:00:00' }));
    await me.save(me.coffee({ happenedAt: '2025-04-01T00:00:00' }));

    expect(await typesFound('month=2025-03')).toEqual(['money_in', 'transfer']);
    expect(await typesFound('month=2025-03&type=transfer')).toEqual(['transfer']);
    expect(await typesFound('text=ACME')).toEqual(['money_in']);
    expect(await typesFound('month=2025-04&text=coffee')).toEqual(['expense']);
  });

  it('treats symbols in a search as ordinary text', async () => {
    expect(await typesFound('text=%25')).toEqual([]);
  });

  it.each(['?month=2026-13', '?type=unknown', '/expense/1', '/unknown/1'])(
    'does not understand %s',
    async (address) => {
      const problem = await me.getProblem('GET', `/api/entries${address}`);
      expect(problem).toMatchObject({ status: 404 });
    },
  );
});

it('needs a signed-in user', async () => {
  const visitor = new TestClient(createApp({ database }));
  expect(await visitor.getProblem('GET', '/api/entries')).toMatchObject({ status: 401 });
  expect(await visitor.getProblem('PUT', '/api/entries', {})).toMatchObject({ status: 401 });
});
