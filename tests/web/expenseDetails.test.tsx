// @vitest-environment jsdom
import { screen, waitFor } from '@testing-library/react';
import { expect, it } from 'vitest';
import { renderApp } from '../support/renderApp.tsx';
import { findSavedEntries, useSignedInUser } from '../support/signedInApp.ts';

const signedInUser = useSignedInUser();

const save = () => screen.getByRole('button', { name: /^Save/ });

/** Opens a new ₹350 expense called `description` and chooses Coffee. */
async function startExpense(description: string) {
  const user = renderApp(signedInUser(), '/new/expense');
  await user.type(await screen.findByLabelText('Amount'), '350');
  await user.click(screen.getByLabelText('Food & Drinks'));
  await user.click(screen.getByLabelText('Coffee'));
  await user.type(screen.getByLabelText('Description'), description);
  return user;
}

it('divides a bill between categories, and gives the main one what is left', async () => {
  const me = signedInUser();
  const user = await startExpense('Mall');
  await user.click(screen.getByText('More than one category'));
  await user.click(screen.getByRole('button', { name: 'Add a category' }));
  await user.type(screen.getByLabelText('Category 2: amount'), '200');
  expect(screen.getByRole('cell', { name: '150' })).toBeTruthy();
  await user.click(save());
  expect((await screen.findByRole('alert')).textContent).toBe(
    'Choose a subcategory for each part.',
  );

  await user.selectOptions(screen.getByLabelText('Category 2'), 'Clothing');
  await user.click(save());
  await waitFor(() => expect(window.location.pathname).toBe('/'));
  expect(await findSavedEntries(me, 'Mall')).toMatchObject([
    { otherCategories: [{ subcategoryId: me.idOf('expense:Clothing'), amount: 200 }] },
  ]);
});

it('adds a tag, and offers it the next time', async () => {
  const user = await startExpense('Beach shack');
  await user.click(screen.getByText('Tags', { selector: 'summary' }));
  await user.click(screen.getByRole('button', { name: 'New tag' }));
  await user.type(screen.getByLabelText('Name'), 'Goa trip{Enter}');
  expect((await screen.findByLabelText<HTMLInputElement>('Goa trip')).checked).toBe(true);
  await user.click(save());
  await waitFor(() => expect(window.location.pathname).toBe('/'));
  const [saved] = await findSavedEntries(signedInUser(), 'Beach shack');
  expect(saved).toMatchObject({ tags: ['Goa trip'] });

  renderApp(signedInUser(), '/new/expense');
  expect((await screen.findByLabelText<HTMLInputElement>('Goa trip')).checked).toBe(false);
});

it('lists items, and explains a difference as a discount', async () => {
  const user = await startExpense('Snacks');
  await user.click(screen.getByText('Items'));
  const addItem = screen.getByRole('button', { name: 'Add an item' });
  await user.click(addItem);
  await user.type(screen.getByLabelText('Item 1'), 'Peanuts');
  await user.type(screen.getByLabelText('Item 1: price'), '400');
  expect(screen.getByText(/add up to ₹400, which is ₹50 more/)).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'It is a discount' }));
  expect(screen.queryByText(/add up to/)).toBeNull();

  await user.click(addItem); // Left empty, so it is not saved.
  await user.click(save());
  await waitFor(() => expect(window.location.pathname).toBe('/'));
  expect(await findSavedEntries(signedInUser(), 'Snacks')).toMatchObject([
    {
      amount: 350,
      items: [
        { name: 'Peanuts', amount: 400 },
        { amount: -50, isAdjustment: true },
      ],
    },
  ]);
});

it('can take the amount from the items', async () => {
  const user = await startExpense('More snacks');
  await user.click(screen.getByText('Items'));
  await user.click(screen.getByRole('button', { name: 'Add an item' }));
  await user.type(screen.getByLabelText('Item 1: price'), '300');
  await user.click(screen.getByRole('button', { name: 'Change the amount to ₹300' }));
  expect(screen.getByRole('button', { name: 'Save ₹300' })).toBeTruthy();
});
