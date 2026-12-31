import { randomUUID } from 'node:crypto';
import { expect, it } from 'vitest';
import type { Lists } from '../../src/shared/api.ts';
import { useSignedInUser } from '../support/signedInApp.ts';

const signedInUser = useSignedInUser();
const getLists = () => signedInUser().get<Lists>('/api/lists');
const put = async (path: string, body?: unknown) =>
  (await signedInUser().request('PUT', `/api/lists/${path}`, body)).status;
const remove = (path: string) => signedInUser().getProblem('DELETE', `/api/lists/${path}`);

it('adds, renames, orders and chooses a default account', async () => {
  const me = signedInUser();
  const hdfc = { id: randomUUID(), name: 'HDFC' };
  expect(await put('accounts', hdfc)).toBe(204);
  expect(await put('accounts', { ...hdfc, name: 'HDFC Bank' })).toBe(204);
  const order = [hdfc.id, me.idOf('Cash'), me.idOf('SBI'), me.idOf('PNB')];
  expect(await put('accounts/order', { ids: order })).toBe(204);
  expect(await put(`accounts/${hdfc.id}/default`)).toBe(204);

  const { accounts } = await getLists();
  expect(accounts.map(({ name }) => name)).toEqual(['HDFC Bank', 'Cash', 'SBI', 'PNB']);
  expect(accounts.filter(({ isDefault }) => isDefault).map(({ id }) => id)).toEqual([hdfc.id]);
  expect(await remove(`accounts/${hdfc.id}`)).toMatchObject({ code: 'NEEDED' });
  const taken = { id: randomUUID(), name: 'cash' };
  expect(await me.getProblem('PUT', '/api/lists/accounts', taken)).toMatchObject({ field: 'name' });
});

it('gives a new category its own "Other", which always stays', async () => {
  const category = { id: randomUUID(), kind: 'expense', name: 'Pets', icon: 'heart' };
  await put('categories', category);
  await put('categories', category); // The same request sent twice adds one.
  const food = { id: randomUUID(), categoryId: category.id, name: 'Dog food', icon: null };
  await put('subcategories', food);

  const pets = (await getLists()).categories.filter(({ name }) => name === 'Pets');
  expect(pets).toHaveLength(1);
  expect(pets[0]!.icon).toBe('heart');
  expect(pets[0]!.subcategories.map(({ name }) => name)).toEqual(['Dog food', 'Other']);
  const other = pets[0]!.subcategories[1]!;
  expect(await remove(`subcategories/${other.id}`)).toMatchObject({ code: 'NEEDED' });

  await signedInUser().request('DELETE', `/api/lists/categories/${category.id}`);
  expect((await getLists()).categories.some(({ name }) => name === 'Pets')).toBe(false);
});

it('archives what saved entries use, instead of deleting it', async () => {
  const me = signedInUser();
  const coffee = me.idOf('expense:Coffee');
  const saved = await me.save(me.coffee());
  expect(await remove(`subcategories/${coffee}`)).toMatchObject({ code: 'IN_USE' });
  const { categories } = await getLists();
  const food = categories.find(({ name }) => name === 'Food & Drinks')!;
  expect(await remove(`categories/${food.id}`)).toMatchObject({ code: 'IN_USE' });

  expect(await put(`subcategories/${coffee}/archived`, { archived: true })).toBe(204);
  const refused = await me.getProblem('PUT', '/api/entries', me.coffee());
  expect(refused).toMatchObject({ field: 'subcategoryId' });
  expect((await me.save({ ...saved, amount: 40 })).amount).toBe(40);
});

it('keeps one category of each kind', async () => {
  const { categories } = await getLists();
  const [first, last] = categories.filter(({ kind }) => kind === 'savings');
  expect(await put(`categories/${first!.id}/archived`, { archived: true })).toBe(204);
  expect(await remove(`categories/${last!.id}`)).toMatchObject({ code: 'NEEDED' });
});

it('moves entries to another subcategory, which then allows deleting the first', async () => {
  const me = signedInUser();
  const { categories } = await getLists();
  const transport = categories.find(({ name }) => name === 'Transport')!;
  const bus = { id: randomUUID(), categoryId: transport.id, name: 'Bus', icon: null };
  await put('subcategories', bus);
  const petrol = me.idOf('expense:Petrol');
  const movies = me.idOf('expense:Movies');
  const plain = await me.save({ ...me.coffee(), subcategoryId: bus.id });
  const divided = await me.save({
    ...me.coffee(),
    amount: 300,
    subcategoryId: petrol,
    otherCategories: [
      { subcategoryId: bus.id, amount: 100 },
      { subcategoryId: movies, amount: 50 },
    ],
  });
  expect(await remove(`subcategories/${bus.id}`)).toMatchObject({ code: 'IN_USE' });

  const path = `/api/lists/subcategories/${bus.id}/entries`;
  const otherKind = { toId: me.idOf('money_in:Salary') };
  expect(await me.getProblem('PUT', path, otherKind)).toMatchObject({ field: 'toId' });
  const moved = await me.request('PUT', path, { toId: petrol });
  expect(await moved.json()).toEqual({ count: 2 });

  expect(await me.get(`/api/entries/expense/${plain.id}`)).toMatchObject({
    subcategoryId: petrol,
    version: plain.version + 1,
  });
  // The two lines for Petrol became one.
  expect(await me.get(`/api/entries/expense/${divided.id}`)).toMatchObject({
    amount: 300,
    subcategoryId: petrol,
    otherCategories: [{ subcategoryId: movies, amount: 50 }],
  });
  const deleted = await me.request('DELETE', `/api/lists/subcategories/${bus.id}`);
  expect(deleted.status).toBe(204);
});
