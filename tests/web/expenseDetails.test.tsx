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
