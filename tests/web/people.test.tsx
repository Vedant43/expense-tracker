// @vitest-environment jsdom
import { screen } from '@testing-library/react';
import { beforeAll, expect, it } from 'vitest';
import { renderApp } from '../support/renderApp.tsx';
import { useSignedInUser } from '../support/signedInApp.ts';

const signedInUser = useSignedInUser();
let aman: string;

const readRows = () =>
  screen.getAllByRole('row').map((row) => [...row.children].map((cell) => cell.textContent));

beforeAll(async () => {
  const me = signedInUser();
  aman = await me.addPerson('Aman');
  await me.addPerson('Neha');
  const mine = (share: number, paid: number) => ({ person: 'me', share, paid });
  const theirs = (share: number, paid: number) => ({ person: aman, share, paid });
  await me.save(
    me.coffee({ amount: 600, description: 'Team dinner', split: [mine(300, 600), theirs(300, 0)] }),
  );
  await me.save(
    me.coffee({
      amount: 500,
      accountId: null,
      description: 'Movie tickets',
      happenedAt: '2026-01-30T18:00:00',
      split: [mine(250, 0), theirs(250, 500)],
    }),
  );
});

it('keeps what I am owed apart from what I owe', async () => {
  const user = renderApp(signedInUser(), '/people');
  await screen.findByRole('table');
  expect(readRows().slice(1)).toEqual([
    ['Aman', '300', '250'],
    ['Neha', '', ''],
  ]);

  await user.click(screen.getByRole('link', { name: 'Aman' }));
  expect(await screen.findByText('Aman owes you ₹50 overall.')).toBeDefined();
  expect(readRows().slice(1)).toEqual([
    ['Movie tickets30 Jan 2026', '', '250'],
    ['Team dinner31 Jan 2026', '300', ''],
  ]);
});

it('adds and renames a person', async () => {
  const user = renderApp(signedInUser(), '/people');
  await user.click(await screen.findByRole('button', { name: 'Add a person' }));
  await user.type(screen.getByLabelText('Name'), 'aman{Enter}');
  expect((await screen.findByRole('alert')).textContent).toContain('already have someone');
  await user.type(screen.getByLabelText('Name'), ' two{Enter}');

  await user.click(await screen.findByRole('link', { name: 'aman two' }));
  await user.click(await screen.findByRole('button', { name: 'Edit name' }));
  await user.clear(screen.getByLabelText('Name'));
  await user.type(screen.getByLabelText('Name'), 'Zoya{Enter}');
  expect(await screen.findByRole('heading', { name: 'Zoya' })).toBeDefined();
  expect(screen.getByText('You are settled.')).toBeDefined();
});
