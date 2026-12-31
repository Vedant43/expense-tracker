// @vitest-environment jsdom
import { screen, waitFor, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import type { Lists } from '../../src/shared/api.ts';
import { renderApp } from '../support/renderApp.tsx';
import { useSignedInUser } from '../support/signedInApp.ts';

const signedInUser = useSignedInUser();
const getLists = () => signedInUser().get<Lists>('/api/lists');
const sheet = () => within(screen.getByRole('dialog'));

it('adds an account, moves it up and makes it the default', async () => {
  const user = renderApp(signedInUser(), '/settings');
  await user.click(await screen.findByRole('link', { name: 'Accounts' }));
  await user.click(await screen.findByRole('button', { name: 'Add an account' }));
  await user.type(sheet().getByLabelText('Name'), 'HDFC');
  await user.click(sheet().getByRole('button', { name: 'Save' }));

  await user.click(await screen.findByRole('button', { name: 'Move HDFC up' }));
  await waitFor(async () =>
    expect((await getLists()).accounts.map(({ name }) => name)).toEqual([
      ...['SBI', 'PNB', 'HDFC', 'Cash'],
    ]),
  );
  await user.click(screen.getByRole('button', { name: 'HDFC' }));
  await user.click(sheet().getByRole('button', { name: 'Make this the default' }));
  expect(await screen.findByRole('button', { name: 'HDFC Default' })).toBeTruthy();

  await user.click(screen.getByRole('button', { name: 'HDFC Default' }));
  await user.click(sheet().getByRole('button', { name: 'Archive' }));
  expect((await screen.findByRole('alert')).textContent).toMatch(/Make another one the default/);
});

it('adds a category with an icon and a subcategory, ready for an expense', async () => {
  const user = renderApp(signedInUser(), '/settings/categories/expense');
  await user.click(await screen.findByRole('button', { name: 'Add a category' }));
  await user.type(sheet().getByLabelText('Name'), 'Pets');
  await user.click(sheet().getByLabelText('heart'));
  await user.click(sheet().getByRole('button', { name: 'Save' }));
  await user.click(await screen.findByRole('link', { name: 'Pets' }));
  await user.click(await screen.findByRole('button', { name: 'Add a subcategory' }));
  await user.type(sheet().getByLabelText('Name'), 'Dog food');
  await user.click(sheet().getByRole('button', { name: 'Save' }));
  expect(await screen.findByRole('button', { name: 'Dog food' })).toBeTruthy();
  const pets = (await getLists()).categories.find(({ name }) => name === 'Pets');
  expect(pets).toMatchObject({ icon: 'heart', kind: 'expense' });

  renderApp(signedInUser(), '/new/expense');
  await user.click(await screen.findByLabelText('Pets'));
  expect(screen.getByLabelText('Dog food')).toBeTruthy();
});

it('keeps the icon when a category is renamed, and explains why it cannot be deleted', async () => {
  const me = signedInUser();
  await me.save(me.coffee());
  const { categories } = await getLists();
  const food = categories.find(({ name }) => name === 'Food & Drinks')!;
  const user = renderApp(me, `/settings/category/${food.id}`);
  await user.click(await screen.findByRole('button', { name: 'Edit category' }));
  await user.clear(sheet().getByLabelText('Name'));
  await user.type(sheet().getByLabelText('Name'), 'Eating');
  await user.click(sheet().getByRole('button', { name: 'Save' }));
  expect(await screen.findByRole('heading', { name: 'Eating' })).toBeTruthy();
  const renamed = (await getLists()).categories.find(({ id }) => id === food.id);
  expect(renamed).toMatchObject({ name: 'Eating', icon: 'knifeFork' });

  await user.click(screen.getByRole('button', { name: 'Edit category' }));
  await user.click(sheet().getByRole('button', { name: 'Delete' }));
  expect((await screen.findByRole('alert')).textContent).toMatch(/Archive it instead/);
});

it('moves the entries of a subcategory and then deletes it', async () => {
  const me = signedInUser();
  const petrol = await me.save({ ...me.coffee(), subcategoryId: me.idOf('expense:Petrol') });
  const transport = (await getLists()).categories.find(({ name }) => name === 'Transport')!;
  const user = renderApp(me, `/settings/category/${transport.id}`);
  await user.click(await screen.findByRole('button', { name: 'Petrol' }));
  const target = me.idOf('expense:Parking');
  await user.selectOptions(sheet().getByLabelText('Move its entries to'), target);
  await user.click(sheet().getByRole('button', { name: 'Move entries' }));
  expect((await sheet().findByRole('status')).textContent).toBe('Moved: 1.');
  await user.click(sheet().getByRole('button', { name: 'Delete' }));

  await waitFor(() => expect(screen.queryByRole('button', { name: 'Petrol' })).toBeNull());
  expect(await me.get(`/api/entries/expense/${petrol.id}`)).toMatchObject({
    subcategoryId: target,
  });
});
