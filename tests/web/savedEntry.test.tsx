// @vitest-environment jsdom
import { screen, waitFor } from '@testing-library/react';
import { expect, it } from 'vitest';
import { renderApp } from '../support/renderApp.tsx';
import { findSavedEntries, useSignedInUser } from '../support/signedInApp.ts';

const signedInUser = useSignedInUser();
const amountField = () => screen.findByLabelText<HTMLInputElement>('Amount');

it('edits an entry in place', async () => {
  const me = signedInUser();
  const coffee = await me.save(me.coffee({ description: 'Edited coffee', place: 'Office' }));
  const user = renderApp(me, `/entries/expense/${coffee.id}`);

  const amount = await amountField();
  expect(amount.value).toBe('30');
  expect(screen.getByLabelText<HTMLInputElement>('Coffee').checked).toBe(true);
  await user.clear(amount);
  await user.type(amount, '45');
  await user.click(screen.getByRole('button', { name: /^Save/ }));

  await waitFor(() => expect(window.location.pathname).toBe('/'));
  expect(await findSavedEntries(me, 'Edited coffee')).toEqual([
    { ...coffee, amount: 45, version: 2 },
  ]);
});

it('repeats an entry as a new one dated now', async () => {
  const me = signedInUser();
  const coffee = await me.save(me.coffee({ description: 'Repeated coffee' }));
  const user = renderApp(me, `/entries/expense/${coffee.id}/repeat`);

  await amountField();
  await user.click(screen.getByRole('button', { name: /^Save/ }));

  await waitFor(() => expect(window.location.pathname).toBe('/'));
  const [copy, original] = await findSavedEntries(me, 'Repeated coffee');
  expect(original).toEqual(coffee);
  expect(copy).toMatchObject({ amount: 30, subcategoryId: coffee.subcategoryId });
  expect(copy!.happenedAt > coffee.happenedAt).toBe(true);
});

it('asks before deleting', async () => {
  const me = signedInUser();
  const coffee = await me.save(me.coffee({ description: 'Unwanted coffee' }));
  const user = renderApp(me, `/entries/expense/${coffee.id}`);

  await user.click(await screen.findByRole('button', { name: 'Delete' }));
  expect(await findSavedEntries(me, 'Unwanted')).toHaveLength(1);
  await user.click(screen.getByRole('button', { name: 'Delete entry' }));

  await waitFor(() => expect(window.location.pathname).toBe('/history'));
  expect(await findSavedEntries(me, 'Unwanted')).toEqual([]);
});

it('says so when the entry no longer exists', async () => {
  renderApp(signedInUser(), `/entries/expense/${crypto.randomUUID()}`);
  expect((await screen.findByRole('alert')).textContent).toContain('does not exist');
});
