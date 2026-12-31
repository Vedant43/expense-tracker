import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/server/app.ts';
import type { Database } from '../../src/server/database/connection.ts';
import { migrate } from '../../src/server/database/migrate.ts';
import type { HomeSummary, Lists } from '../../src/shared/api.ts';
import { SignedInUser } from '../support/signedInUser.ts';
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

const homeFor = (month: string, user = me) => user.get<HomeSummary>(`/api/home?month=${month}`);

describe('home', () => {
  it('reports each kind of entry in its own month', async () => {
    const happenedAt = '2024-05-15T10:00:00';
    await me.save(me.coffee({ happenedAt: '2024-04-30T23:59:59', amount: 100 }));
    const coffee = await me.save(me.coffee({ happenedAt, amount: 250 }));
    await me.save(me.salary({ happenedAt, amount: 50_000 }));
    await me.save(me.cashWithdrawal({ happenedAt }));

    const home = await homeFor('2024-05');
    expect(home).toMatchObject({
      spending: 250,
      moneyIn: 50_000,
      netCashFlow: 49_750,
      netContributions: 0,
      owedToMe: 0,
      iOwe: 0,
    });
    expect(home.recentEntries).toHaveLength(4);
    expect(home.entries).toHaveLength(3);
    expect(home.days).toEqual([{ date: '2024-05-15', spending: 250 }]);
    expect((await homeFor('2024-05', stranger)).spending).toBe(0);

    await me.save({ ...coffee, happenedAt: '2024-03-15T10:00:00' });
    expect((await homeFor('2024-05')).spending).toBe(0);
    expect((await homeFor('2024-03')).spending).toBe(250);
  });

  it('shows six months of spending, ending with an older chosen month', async () => {
    const { trend } = await homeFor('2024-05');
    expect(trend.map((item) => item.month)).toEqual([
      '2023-12',
      '2024-01',
      '2024-02',
      '2024-03',
      '2024-04',
      '2024-05',
    ]);
    expect(trend.at(-2)).toEqual({ month: '2024-04', spending: 100 });
  });
});

describe('lists', () => {
  it('keep the default order, with Other last', async () => {
    const { accounts, categories } = await me.get<Lists>('/api/lists');
    expect(accounts.map((account) => account.name)).toEqual(['SBI', 'PNB', 'Cash']);
    expect(accounts.map((account) => account.isDefault)).toEqual([true, false, false]);
    const food = categories.find((category) => category.name === 'Food & Drinks')!;
    expect(food.subcategories.map((subcategory) => subcategory.name)).toEqual([
      'Dinner',
      'Quick Bites',
      'Coffee',
      'Pantry Snacks',
      'Other',
    ]);
  });

  it('suggest my own texts, most recent first', async () => {
    const visit = (day: string, place: string) =>
      me.save(me.coffee({ happenedAt: `2024-06-${day}T09:00:00`, place }));
    await visit('01', 'Airport');
    await visit('02', 'Corner café');
    await visit('03', 'Airport');

    expect((await me.get<Lists>('/api/lists')).suggestions.places).toEqual([
      'Airport',
      'Corner café',
    ]);
    expect((await stranger.get<Lists>('/api/lists')).suggestions.places).toEqual([]);
  });
});

describe('usuals', () => {
  it('offer the latest copy of what is entered most often', async () => {
    const petrol = { subcategoryId: stranger.idOf('expense:Petrol'), description: 'Petrol' };
    await stranger.save(stranger.coffee({ description: 'Only once' }));
    for (const day of ['01', '02', '03']) {
      await stranger.save(stranger.coffee({ happenedAt: `2025-02-${day}T10:00:00` }));
    }
    await stranger.save(stranger.coffee({ ...petrol, amount: 400 }));
    const latest = { ...petrol, amount: 500, happenedAt: '2026-02-05T10:00:00' };
    await stranger.save(stranger.coffee(latest));

    const { usuals } = await stranger.get<Lists>('/api/lists');
    expect(usuals).toMatchObject([{ amount: 30, happenedAt: '2025-02-03T10:00:00' }, latest]);
  });
});
