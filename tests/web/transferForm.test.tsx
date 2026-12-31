// @vitest-environment jsdom
import { screen, waitFor, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { renderApp } from '../support/renderApp.tsx';
import { findSavedEntries, useSignedInUser } from '../support/signedInApp.ts';

const signedInUser = useSignedInUser();

it('never offers the same account on both sides', async () => {
  const me = signedInUser();
  const user = renderApp(me, '/new/transfer');

  await user.type(await screen.findByLabelText('Amount'), '2000');
  const from = within(screen.getByRole('group', { name: 'From' }));
  const to = within(screen.getByRole('group', { name: 'To' }));
  expect(to.queryByLabelText('SBI')).toBeNull();

  await user.click(to.getByLabelText('Cash'));
  await user.click(from.getByLabelText('Cash'));
  await user.click(screen.getByRole('button', { name: 'Save' }));
  expect((await screen.findByRole('alert')).textContent).toBe('Choose the account it goes to.');

  await user.click(to.getByLabelText('PNB'));
  await user.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(window.location.pathname).toBe('/'));
  expect(await findSavedEntries(me, '')).toMatchObject([
    { amount: 2000, accountId: me.idOf('Cash'), toAccountId: me.idOf('PNB') },
  ]);
});
