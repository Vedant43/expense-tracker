// @vitest-environment jsdom
import { screen } from '@testing-library/react';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createApp } from '../../src/server/app.ts';
import type { Database } from '../../src/server/database/connection.ts';
import { migrate } from '../../src/server/database/migrate.ts';
import { renderApp } from '../support/renderApp.tsx';
import { SignedInUser } from '../support/signedInUser.ts';
import { openTestDatabase } from '../support/testDatabase.ts';

let database: Database;
let me: SignedInUser;

beforeAll(async () => {
  database = await openTestDatabase();
  await migrate(database);
  me = await SignedInUser.create(createApp({ database }), database, 'vedant');
}, 30_000);
afterAll(() => database.close());

it('has five destinations in order', async () => {
  renderApp(me);
  const navigation = await screen.findByRole('navigation', { name: 'Main' });
  const labels = [...navigation.children].map((item) => item.textContent);
  expect(labels).toEqual(['Home', 'History', 'Add', 'People', 'Insights']);
});

it('opens the chosen screen and marks it as current', async () => {
  const user = renderApp(me);
  await user.click(await screen.findByRole('link', { name: 'History' }));
  expect(await screen.findByRole('heading', { name: 'History' })).toBeTruthy();
  const current = screen.getByRole('link', { current: 'page' });
  expect(current.textContent).toBe('History');
});

it('asks what to add', async () => {
  const user = renderApp(me);
  await user.click(await screen.findByRole('button', { name: 'Add' }));
  expect(screen.getByRole('dialog', { name: 'Add' })).toBeTruthy();
  await user.click(screen.getByRole('link', { name: 'Transfer' }));
  expect(window.location.pathname).toBe('/new/transfer');
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('signs out and back in', async () => {
  const user = renderApp(me, '/settings');
  await user.click(await screen.findByRole('button', { name: 'Sign out' }));

  await user.type(await screen.findByLabelText('Name'), 'vedant');
  await user.type(screen.getByLabelText('Password'), 'wrong');
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
  expect((await screen.findByRole('alert')).textContent).toContain('not right');

  await user.clear(screen.getByLabelText('Password'));
  await user.type(screen.getByLabelText('Password'), 'a long password');
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
  expect(await screen.findByRole('navigation', { name: 'Main' })).toBeTruthy();
});
