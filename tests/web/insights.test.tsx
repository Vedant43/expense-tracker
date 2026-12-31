// @vitest-environment jsdom
import { screen, waitFor, within } from '@testing-library/react';
import { beforeAll, expect, it } from 'vitest';
import { renderApp } from '../support/renderApp.tsx';
import { useSignedInUser } from '../support/signedInApp.ts';

const signedInUser = useSignedInUser();
const JANUARY = '/insights?from=2026-01-01&to=2026-01-31';

beforeAll(async () => {
  const me = signedInUser();
  const rahul = await me.addPerson('Rahul');
  // 31 January 2026 was a Saturday.
  const coffee = { place: 'Third Wave', happenedAt: '2026-01-31T10:00:00' };
  await me.save(me.coffee(coffee));
  await me.save(me.coffee({ ...coffee, companions: [rahul] }));
  await me.save(me.treat(rahul, coffee));
  await me.save(
    me.coffee({
      amount: 350,
      description: 'Mall',
      happenedAt: '2026-01-10T18:00:00',
      otherCategories: [{ subcategoryId: me.idOf('expense:Clothing'), amount: 250 }],
    }),
  );
  await me.save(me.coffee({ amount: 100, happenedAt: '2025-12-20T10:00:00' }));
  await me.save(me.salary({ happenedAt: '2026-01-01T09:00:00' }));
});

const readRows = (table: string) =>
  within(screen.getByRole('table', { name: table }))
    .getAllByRole('row')
    .map((row) => [...row.children].map((cell) => cell.textContent));

it('compares a month, and groups its spending in different ways', async () => {
  const user = renderApp(signedInUser(), JANUARY);
  expect(await screen.findByText('₹310 more than December 2025')).toBeTruthy();
  expect(readRows('Spending by category')).toEqual([
    ['Shoppingonce', '250'],
    ['Food & Drinks4 times', '160'],
  ]);
  expect(readRows('What you do most')).toEqual([['Coffee1 of them free', '4 times', '160']]);
  expect(readRows('Money In')).toEqual([['Salaryonce', '50,000']]);

  await user.selectOptions(screen.getByLabelText('Spending by'), 'place');
  expect(readRows('Spending by place')).toEqual([
    ['No placeonce', '350'],
    ['Third Wave3 times', '60'],
  ]);
  await user.selectOptions(screen.getByLabelText('Spending by'), 'person');
  expect(readRows('Spending by person')).toEqual([
    ['Only me2 times', '380'],
    ['Rahul2 times', '30'],
  ]);
});

it('opens the entries behind a row, and goes back to the same view', async () => {
  const user = renderApp(signedInUser(), `${JANUARY}&by=place`);
  await user.click(await screen.findByRole('link', { name: /^Third Wave/ }));
  expect(await screen.findByRole('heading', { name: 'Third Wave' })).toBeTruthy();
  expect(screen.getByText('₹60')).toBeTruthy();
  expect(screen.queryByText(/Mall/)).toBeNull();
  await user.click(screen.getByRole('button', { name: 'Back' }));
  expect(await screen.findByRole('table', { name: 'Spending by place' })).toBeTruthy();
});

it('counts only the part of a bill that belongs to the category', async () => {
  const user = renderApp(signedInUser(), JANUARY);
  await user.click(await screen.findByRole('link', { name: /^Shopping/ }));
  expect(await screen.findByText('₹250')).toBeTruthy();
  expect(readRows('Subcategories')).toEqual([['Clothingonce', '250']]);
  expect(screen.getByText(/also cover other categories/)).toBeTruthy();
});

it('reads a bar, and a time of the week', async () => {
  const user = renderApp(signedInUser(), JANUARY);
  await user.click(await screen.findByLabelText('10 Jan 2026: ₹350'));
  expect(screen.getByText(/^10 Jan 2026: ₹350/)).toBeTruthy();
  await user.click(screen.getByLabelText('Weekly'));
  expect(screen.getByLabelText('5 Jan 2026 to 11 Jan 2026: ₹350')).toBeTruthy();

  await user.click(screen.getByRole('link', { name: 'Sat Morning: ₹60' }));
  expect(await screen.findByRole('heading', { name: 'Sat Morning' })).toBeTruthy();
});

it('shows the dates I choose', async () => {
  const user = renderApp(signedInUser(), '/insights');
  await user.click(await screen.findByLabelText('Choose dates'));
  const from = screen.getByLabelText('From');
  await user.clear(from);
  await user.type(from, '2025-12-15');
  await waitFor(() => expect(window.location.search).toContain('from=2025-12-15'));
});
