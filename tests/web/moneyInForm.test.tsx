// @vitest-environment jsdom
import { screen, waitFor } from '@testing-library/react';
import { expect, it } from 'vitest';
import { renderApp } from '../support/renderApp.tsx';
import { findSavedEntries, useSignedInUser } from '../support/signedInApp.ts';

const signedInUser = useSignedInUser();

it('starts at Salary, so only the amount is needed', async () => {
  const me = signedInUser();
  const user = renderApp(me, '/new/money_in');

  await user.type(await screen.findByLabelText('Amount'), '50000');
  await user.click(screen.getByRole('button', { name: /^Save/ }));

  await waitFor(() => expect(window.location.pathname).toBe('/'));
  expect(await findSavedEntries(me, '')).toMatchObject([
    {
      type: 'money_in',
      amount: 50_000,
      accountId: me.idOf('SBI'),
      subcategoryId: me.idOf('money_in:Salary'),
    },
  ]);
});
