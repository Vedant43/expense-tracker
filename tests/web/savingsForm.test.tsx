// @vitest-environment jsdom
import { screen, waitFor } from '@testing-library/react';
import { expect, it } from 'vitest';
import { renderApp } from '../support/renderApp.tsx';
import { findSavedEntries, useSignedInUser } from '../support/signedInApp.ts';

const signedInUser = useSignedInUser();

it('saves into another account, and says what will move', async () => {
  const me = signedInUser();
  const user = renderApp(me, '/new/savings');
  await user.type(await screen.findByLabelText('Amount'), '5000');
  expect(screen.getByText('₹5,000 is set aside in SBI. No money moves.')).toBeTruthy();

  await user.click(screen.getByLabelText('Savings'));
  await user.click(screen.getByLabelText('Emergency Fund'));
  await user.click(screen.getByLabelText('To another of my accounts'));
  await user.click(screen.getByRole('button', { name: /^Save/ }));
  expect((await screen.findByRole('alert')).textContent).toBe('Choose the account it goes to.');

  await user.selectOptions(screen.getByLabelText('To'), 'PNB');
  expect(screen.getByText(/moves from SBI to PNB/)).toBeTruthy();
  await user.click(screen.getByRole('button', { name: /^Save/ }));
  await waitFor(() => expect(window.location.pathname).toBe('/'));
  expect(await findSavedEntries(me, '')).toMatchObject([
    { type: 'savings', amount: 5000, how: 'across', toAccountId: me.idOf('PNB') },
  ]);
});
