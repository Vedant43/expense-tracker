// @vitest-environment jsdom
import { screen, waitFor, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { renderApp } from '../support/renderApp.tsx';
import { findSavedEntries, useSignedInUser } from '../support/signedInApp.ts';

const signedInUser = useSignedInUser();

it('invites a new user to add something', async () => {
  renderApp(signedInUser());
  expect(await screen.findByText('Nothing yet. Tap Add to start.')).toBeTruthy();
});

it('shows the totals, trend and entries of the chosen month', async () => {
  const me = signedInUser();
  await me.save(me.coffee({ amount: 1500, description: 'Team coffee', place: 'Cafe' }));
  await me.save(me.coffee({ amount: 200, happenedAt: '2025-12-15T10:00:00' }));
  await me.save(me.salary());
  await me.save(me.cashWithdrawal());
  const user = renderApp(me, '/?month=2026-01');

  const totals = within(await screen.findByRole('region', { name: 'Totals' }));
  const totalOf = (label: string) => totals.getByText(label).nextElementSibling?.textContent;
  expect(totalOf('My spending')).toBe('₹1,500');
  expect(totalOf('Money In')).toBe('₹50,000');
  expect(totalOf('Net cash flow')).toBe('₹48,500');
  expect(screen.getByRole('button', { name: 'January 2026: ₹1,500' })).toBeTruthy();
  expect(screen.getByText('Coffee · Cafe · SBI')).toBeTruthy();
  expect(screen.getByText('SBI → Cash')).toBeTruthy();
  expect(screen.getByText('+₹50,000')).toBeTruthy();

  await user.click(screen.getByRole('button', { name: 'Previous month' }));
  await waitFor(() => expect(totalOf('My spending')).toBe('₹200'));
  expect(screen.getByRole('heading', { name: 'December 2025' })).toBeTruthy();
});

it('repeats a coffee in two taps', async () => {
  const me = signedInUser();
  await me.save(me.coffee({ description: 'Usual coffee' }));
  const user = renderApp(me);

  await user.click(await screen.findByRole('link', { name: 'Repeat Usual coffee' }));
  await user.click(await screen.findByRole('button', { name: 'Save' }));
  await waitFor(async () => expect(await findSavedEntries(me, 'Usual coffee')).toHaveLength(2));
  await screen.findByRole('navigation', { name: 'Main' });
  await waitFor(() => expect(screen.getAllByText('Usual coffee')).toHaveLength(2));
});
