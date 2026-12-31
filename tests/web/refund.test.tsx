// @vitest-environment jsdom
import { screen, waitFor } from '@testing-library/react';
import { expect, it } from 'vitest';
import type { Refund } from '../../src/shared/api.ts';
import { renderApp } from '../support/renderApp.tsx';
import { useSignedInUser } from '../support/signedInApp.ts';

const signedInUser = useSignedInUser();

const readRows = () =>
  screen.getAllByRole('row').map((row) => [...row.children].map((cell) => cell.textContent));

it('refunds part of an expense and shows the real cost', async () => {
  const me = signedInUser();
  const shoes = await me.save(me.coffee({ amount: 2000, description: 'Shoes' }));
  const user = renderApp(me, `/entries/expense/${shoes.id}`);
  await user.click(await screen.findByRole('link', { name: 'Refund' }));
  await user.type(await screen.findByLabelText('Amount'), '500');
  expect(screen.getByText(/lowers your spending in January 2026/)).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'Save ₹500' }));

  expect(await screen.findByRole('heading', { name: 'Refunds' })).toBeTruthy();
  expect(screen.getByText(/from before these refunds/)).toBeTruthy();
  const [refund] = await me.get<Refund[]>(`/api/refunds?bill=${shoes.id}`);
  await user.click(screen.getByRole('button', { name: 'Cancel' }));
  await user.click(await screen.findByRole('link', { name: 'History' }));
  const refundMonth = refund!.happenedAt.slice(0, 7);
  expect(await screen.findByText('₹500 back · into SBI')).toBeTruthy();
  expect(refundMonth > '2026-01').toBe(true);

  renderApp(me, '/history?month=2026-01');
  await screen.findByText(/^Was ₹2,000/);
  expect(readRows().at(-1)).toEqual(['31SatJan', 'ShoesWas ₹2,000 · Coffee · SBI', '1,500', '']);
});

it('divides a refund of a shared bill in proportion, unless I change it', async () => {
  const me = signedInUser();
  const rahul = await me.addPerson('Rahul');
  const bill = await me.save(
    me.coffee({
      amount: 900,
      split: [
        { person: 'me', share: 300, paid: 900 },
        { person: rahul, share: 600, paid: 0 },
      ],
    }),
  );
  const user = renderApp(me, `/entries/expense/${bill.id}/refund`);
  await user.type(await screen.findByLabelText('Amount'), '90');
  expect(screen.getByLabelText<HTMLInputElement>('Me: goes down').value).toBe('30');
  expect(screen.getByLabelText<HTMLInputElement>('Rahul: goes down').value).toBe('60');

  await user.clear(screen.getByLabelText('Me: goes down'));
  await user.click(screen.getByRole('button', { name: 'Save ₹90' }));
  expect((await screen.findByRole('alert')).textContent).toContain('add up to ₹60');
  await user.clear(screen.getByLabelText('Rahul: goes down'));
  await user.type(screen.getByLabelText('Rahul: goes down'), '90');
  await user.click(screen.getByRole('button', { name: 'Save ₹90' }));
  await waitFor(() => expect(window.location.pathname).toBe('/'));
  expect(await me.get(`/api/people/${rahul}`)).toMatchObject({ owedToMe: 510 });
});

it('deletes a refund that was a mistake', async () => {
  const me = signedInUser();
  const shoes = await me.save(me.coffee({ amount: 2000 }));
  await me.request('PUT', '/api/refunds', {
    id: crypto.randomUUID(),
    billId: shoes.id,
    happenedAt: '2026-01-31T23:40:00',
    amount: 500,
    receivedBy: 'me',
    accountId: me.idOf('SBI'),
    shareReductions: [{ person: 'me', amount: 500 }],
    choices: [],
  });
  const user = renderApp(me, `/entries/expense/${shoes.id}`);
  await user.click(await screen.findByRole('button', { name: '31 Jan 2026' }));
  await user.click(screen.getByRole('button', { name: 'Delete refund' }));
  await waitFor(() => expect(screen.queryByRole('heading', { name: 'Refunds' })).toBeNull());
  expect(await me.get(`/api/refunds?bill=${shoes.id}`)).toEqual([]);
});
