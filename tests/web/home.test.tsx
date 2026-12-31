// @vitest-environment jsdom
import { screen, waitFor, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { renderApp } from '../support/renderApp.tsx';
import { findSavedEntries, useSignedInUser } from '../support/signedInApp.ts';

const signedInUser = useSignedInUser();

it('shows the totals of the month and the page of a day', async () => {
  const me = signedInUser();
  await me.save(me.coffee({ amount: 1500, description: 'Team coffee', place: 'Cafe' }));
  await me.save(me.coffee({ amount: 200, happenedAt: '2025-12-15T10:00:00' }));
  await me.save(me.salary());
  await me.save(me.cashWithdrawal());
  const user = renderApp(me, '/?month=2026-01');

  const totals = within(await screen.findByRole('region', { name: 'Totals' }));
  const totalOf = (label: string) => totals.getByText(label).nextElementSibling?.textContent;
  expect(totals.getByText('₹1,500')).toBeTruthy();
  expect(totalOf('Money In')).toBe('₹50,000');
  expect(totalOf('Net cash flow')).toBe('₹48,500');
  expect(screen.getByRole('button', { name: 'January 2026: ₹1,500' })).toBeTruthy();

  // The last day with an expense is already open.
  const page = within(screen.getByRole('region', { name: 'Saturday, 31 January 2026' }));
  expect(page.getByText('Coffee · Cafe · SBI')).toBeTruthy();
  expect(page.getByText('SBI → Cash')).toBeTruthy();
  expect(page.getByText('+₹50,000')).toBeTruthy();

  await user.click(screen.getByRole('button', { name: /^Friday, 30 January 2026: ₹0/ }));
  expect(screen.getByText('Nothing entered.')).toBeTruthy();

  await user.click(screen.getByRole('button', { name: 'Previous month' }));
  await waitFor(() => expect(totals.getByText('₹200')).toBeTruthy());
  expect(screen.getByRole('heading', { name: 'December 2025' })).toBeTruthy();
});

it('repeats a usual coffee in two taps', async () => {
  const me = signedInUser();
  await me.save(me.coffee({ description: 'Usual coffee' }));
  await me.save(me.coffee({ description: 'Usual coffee', happenedAt: '2026-01-02T10:00:00' }));
  const user = renderApp(me);

  await user.click(await screen.findByRole('link', { name: 'Usual coffee ₹30' }));
  await user.click(await screen.findByRole('button', { name: /^Save/ }));
  await waitFor(async () => expect(await findSavedEntries(me, 'Usual coffee')).toHaveLength(3));

  // It is now on today's page.
  expect(await screen.findByRole('link', { name: 'Repeat Usual coffee' })).toBeTruthy();
});
