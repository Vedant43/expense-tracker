import { expect, it } from 'vitest';
import type { EntryList, Lists } from '../../src/shared/api.ts';
import { useSignedInUser } from '../support/signedInApp.ts';

const signedInUser = useSignedInUser();

it('divides one bill between categories, and finds it by any of them', async () => {
  const me = signedInUser();
  const part = { subcategoryId: me.idOf('expense:Clothing'), amount: 200 };
  const bill = await me.save(me.coffee({ amount: 350, otherCategories: [part] }));
  expect(await me.get(`/api/entries/expense/${bill.id}`)).toEqual(bill);

  const found = await me.get<EntryList>('/api/entries?text=clothing');
  expect(found.entries.map(({ id }) => id)).toEqual([bill.id]);

  const undivided = await me.save({ ...bill, otherCategories: [] });
  expect(await me.get(`/api/entries/expense/${bill.id}`)).toEqual(undivided);
});

it.each([
  ['more than the whole bill', 'expense:Clothing', 350],
  ['the main category again', 'expense:Coffee', 100],
  ['a Money In subcategory', 'money_in:Salary', 100],
])('refuses another category with %s', async (_name, subcategory, amount) => {
  const me = signedInUser();
  const otherCategories = [{ subcategoryId: me.idOf(subcategory), amount }];
  const problem = await me.getProblem(
    'PUT',
    '/api/entries',
    me.coffee({ amount: 350, otherCategories }),
  );
  expect(problem).toMatchObject({ status: 400, field: 'otherCategories' });
});

it('keeps one spelling for each tag, and finds expenses by it', async () => {
  const me = signedInUser();
  const first = await me.save(me.coffee({ tags: ['Goa trip', 'Friends'] }));
  expect(first.tags).toEqual(['Friends', 'Goa trip']);
  expect(await me.get(`/api/entries/expense/${first.id}`)).toEqual(first);

  const sent = me.coffee({ tags: ['goa TRIP', 'Goa trip'] });
  const second = await me.save(sent);
  expect(second.tags).toEqual(['Goa trip']);
  expect((await me.save(sent)).version).toBe(1); // The same request sent twice counts once.

  const found = await me.get<EntryList>('/api/entries?text=goa');
  expect(found.entries).toHaveLength(2);
  const lists = await me.get<Lists>('/api/lists');
  expect(lists.suggestions.tags.toSorted()).toEqual(['Friends', 'Goa trip']);

  await me.save({ ...second, tags: [] });
  expect(await me.get(`/api/entries/expense/${sent.id}`)).toMatchObject({ tags: [] });
});

it('lists items without counting their prices again', async () => {
  const me = signedInUser();
  const items = [
    { name: 'Peanuts', amount: 200, isAdjustment: false },
    { name: 'Biscuits', amount: 180, isAdjustment: false },
    { name: 'Tax, tip or discount', amount: -30, isAdjustment: true },
  ];
  const happenedAt = '2025-08-10T10:00:00';
  const bill = await me.save(me.coffee({ amount: 350, items, happenedAt }));
  expect(await me.get(`/api/entries/expense/${bill.id}`)).toEqual(bill);
  expect(await me.get('/api/home?month=2025-08')).toMatchObject({ spending: 350 });
  expect((await me.get<EntryList>('/api/entries?text=biscuits')).entries).toHaveLength(1);

  const wrong = { ...bill, items: items.slice(0, 2) };
  expect(await me.getProblem('PUT', '/api/entries', wrong)).toMatchObject({ field: 'items' });
  const unpriced = { ...items[0]!, amount: null };
  expect((await me.save({ ...bill, items: [unpriced] })).items).toEqual([unpriced]);
});
