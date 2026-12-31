// @vitest-environment jsdom
import { screen, waitFor, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import type { LoanProgress } from '../../src/shared/api.ts';
import { renderApp } from '../support/renderApp.tsx';
import { useSignedInUser } from '../support/signedInApp.ts';

const signedInUser = useSignedInUser();

it('names a loan while recording its EMI, then shows its progress', async () => {
  const me = signedInUser();
  const user = renderApp(me, '/new/expense');
  await user.type(await screen.findByLabelText('Amount'), '5000');
  expect(screen.queryByText('Which loan?')).toBeNull();

  await user.click(screen.getByLabelText('Financial Expenses'));
  await user.click(screen.getByLabelText('EMI'));
  await user.click(screen.getByRole('button', { name: 'New loan' }));
  await user.type(screen.getByLabelText('Name'), 'Laptop{Enter}');
  const chip = await screen.findByLabelText<HTMLInputElement>('Laptop');
  await waitFor(() => expect(chip.checked).toBe(true));
  await user.click(screen.getByRole('button', { name: 'Save ₹5,000' }));
  await waitFor(() => expect(window.location.pathname).toBe('/'));

  await user.click(await screen.findByRole('link', { name: 'Settings' }));
  await user.click(await screen.findByRole('link', { name: 'Loans and EMIs' }));
  await user.click(await screen.findByRole('button', { name: /^Laptop/ }));
  const sheet = within(screen.getByRole('dialog', { name: 'Laptop' }));
  await user.type(sheet.getByLabelText(/^Total installments/), '12');
  await user.type(sheet.getByLabelText(/^Already paid/), '2');
  await user.type(sheet.getByLabelText(/^Price/), '60000');
  await user.click(sheet.getByRole('button', { name: 'Save loan' }));

  expect(await screen.findByText('3 of 12 paid · price ₹60,000')).toBeTruthy();
  expect(await me.get<LoanProgress[]>('/api/loans')).toMatchObject([
    { name: 'Laptop', installmentsPaid: 3, spentSoFar: 5000 },
  ]);
});
