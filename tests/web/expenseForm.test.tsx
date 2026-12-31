// @vitest-environment jsdom
import { screen, waitFor } from '@testing-library/react';
import { expect, it } from 'vitest';
import { renderApp } from '../support/renderApp.tsx';
import { findSavedEntries, useSignedInUser } from '../support/signedInApp.ts';

const signedInUser = useSignedInUser();

it('saves an expense and returns to Home', async () => {
  const me = signedInUser();
  const user = renderApp(me, '/new/expense');

  const amount = await screen.findByLabelText('Amount');
  expect(document.activeElement).toBe(amount);
  await user.type(amount, '1,250');
  await user.selectOptions(screen.getByLabelText('Paid from'), 'PNB');
  await user.click(screen.getByLabelText('Food & Drinks'));
  await user.click(screen.getByLabelText('Dinner'));
  await user.type(screen.getByLabelText('Description'), 'Birthday dinner');
  await user.click(screen.getByRole('button', { name: 'New place' }));
  await user.type(screen.getByLabelText('Name'), 'Barbeque Nation{Enter}');
  await screen.findByLabelText('Barbeque Nation');
  await user.click(screen.getByRole('button', { name: /^Save/ }));

  await waitFor(() => expect(window.location.pathname).toBe('/'));
  expect(await findSavedEntries(me, 'Birthday')).toMatchObject([
    {
      amount: 1250,
      accountId: me.idOf('PNB'),
      subcategoryId: me.idOf('expense:Dinner'),
      place: 'Barbeque Nation',
    },
  ]);
});

it('explains what is missing and keeps the draft', async () => {
  const user = renderApp(signedInUser(), '/new/expense');
  const amount = await screen.findByLabelText<HTMLInputElement>('Amount');

  await user.type(amount, '12.5');
  await user.click(screen.getByRole('button', { name: /^Save/ }));
  expect((await screen.findByRole('alert')).textContent).toBe('Enter whole rupees.');
  expect(amount.getAttribute('aria-invalid')).toBe('true');
  expect(amount.value).toBe('12.5');

  await user.clear(amount);
  await user.type(amount, '12');
  expect(screen.queryByRole('alert')).toBeNull();
  await user.click(screen.getByRole('button', { name: /^Save/ }));
  expect((await screen.findByRole('alert')).textContent).toContain('Choose a category');
});

it('chooses the only subcategory by itself', async () => {
  const user = renderApp(signedInUser(), '/new/expense');
  await user.click(await screen.findByLabelText('Miscellaneous'));
  expect(screen.getByLabelText<HTMLInputElement>('Other').checked).toBe(true);
});
