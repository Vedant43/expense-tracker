// @vitest-environment jsdom
import { randomUUID } from 'node:crypto';
import { screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it } from 'vitest';
import type { PersonDetails } from '../../src/shared/api.ts';
import { renderApp } from '../support/renderApp.tsx';
import { useSignedInUser } from '../support/signedInApp.ts';

const signedInUser = useSignedInUser();
let rahul: string;
let name: string;

const getRahul = () => signedInUser().get<PersonDetails>(`/api/people/${rahul}`);

/** Rahul owes ₹300 for dinner and then ₹350 for a movie. I owe ₹250 for a cab. */
beforeEach(async () => {
  const me = signedInUser();
  name = `Rahul ${randomUUID().slice(0, 4)}`;
  rahul = await me.addPerson(name);
  const share = async (description: string, day: string, half: number, iPaid: boolean) => {
    const paid = (isPayer: boolean) => (isPayer ? half * 2 : 0);
    await me.save(
      me.coffee({
        description,
        amount: half * 2,
        happenedAt: `2026-01-${day}T20:00:00`,
        accountId: iPaid ? me.idOf('SBI') : null,
        split: [
          { person: 'me', share: half, paid: paid(iPaid) },
          { person: rahul, share: half, paid: paid(!iPaid) },
        ],
      }),
    );
  };
  await share('Dinner', '10', 300, true);
  await share('Movie', '12', 350, true);
  await share('Cab', '14', 250, false);
});

it('records a payment for the oldest bills first, and can delete it', async () => {
  const user = renderApp(signedInUser(), `/people/${rahul}`);
  await user.click(await screen.findByRole('link', { name: 'Record a payment' }));
  await user.type(await screen.findByLabelText('Amount'), '400');
  expect(screen.getByLabelText<HTMLInputElement>('For Dinner').value).toBe('300');
  expect(screen.getByLabelText<HTMLInputElement>('For Movie').value).toBe('100');
  await user.click(screen.getByRole('button', { name: 'Save ₹400' }));

  const paid = await screen.findByRole('button', { name: new RegExp(`${name} paid me`) });
  expect(await getRahul()).toMatchObject({ owedToMe: 250, iOwe: 250 });
  expect(screen.queryByText('Dinner')).toBeNull();

  await user.click(paid);
  await user.click(screen.getByRole('button', { name: 'Delete this record' }));
  expect(await screen.findByText('Dinner')).toBeDefined();
  expect(await getRahul()).toMatchObject({ owedToMe: 650, settlements: [] });
});

it('lets me choose what a payment is for, and keeps the rest as credit', async () => {
  const user = renderApp(signedInUser(), `/people/${rahul}/pay`);
  await user.type(await screen.findByLabelText('Amount'), '400');
  await user.clear(screen.getByLabelText('For Dinner'));
  await user.clear(screen.getByLabelText('For Movie'));
  await user.type(screen.getByLabelText('For Movie'), '350');
  expect(screen.getByText(/₹50 is not for any of these/)).toBeDefined();
  await user.click(screen.getByRole('button', { name: 'Save ₹400' }));

  await waitFor(() => expect(window.location.pathname).toBe(`/people/${rahul}`));
  expect(await getRahul()).toMatchObject({ owedToMe: 300, iOwe: 300 });

  await user.click(await screen.findByRole('button', { name: 'Use credit' }));
  expect(screen.getByLabelText<HTMLInputElement>(/^Dinner/).checked).toBe(true);
  await user.click(screen.getByRole('button', { name: 'Use ₹50' }));
  await waitFor(() => expect(screen.queryByText('Credit from a payment')).toBeNull());
  expect(await getRahul()).toMatchObject({ owedToMe: 250, iOwe: 250 });
});

it('sets off the bills I choose', async () => {
  const user = renderApp(signedInUser(), `/people/${rahul}`);
  await user.click(await screen.findByRole('button', { name: 'Set off' }));
  await user.click(screen.getByLabelText(/^Dinner/)); // Leaves the dinner out.
  await user.click(screen.getByRole('button', { name: 'Set off ₹250' }));

  expect(await screen.findByText(/no money moved/)).toBeDefined();
  const { openItems } = await getRahul();
  expect(openItems.map(({ outstanding }) => outstanding)).toEqual([300, 100]);
});

it('forgives one debt', async () => {
  const user = renderApp(signedInUser(), `/people/${rahul}`);
  await user.click(await screen.findByRole('button', { name: 'Forgive a debt' }));
  await user.click(screen.getByLabelText(/^Movie/));
  expect(screen.getByText(/your own spending in January 2026/)).toBeDefined();
  await user.click(screen.getByRole('button', { name: 'Forgive ₹350' }));

  expect(await screen.findByText('Forgiven')).toBeDefined();
  expect(await getRahul()).toMatchObject({ owedToMe: 300 });
});

it('asks what happened to extra money when a paid bill gets smaller', async () => {
  const me = signedInUser();
  const { openItems } = await getRahul();
  const dinner = openItems[0]!;
  await me.request('PUT', '/api/settlements', {
    type: 'payment',
    id: randomUUID(),
    happenedAt: '2026-01-20T10:00:00',
    personId: rahul,
    direction: 'received',
    accountId: me.idOf('SBI'),
    amount: 300,
    allocations: [{ kind: 'bill', id: dinner.id, amount: 300 }],
  });

  const user = renderApp(me, `/entries/expense/${dinner.id}`);
  const amount = await screen.findByLabelText('Amount');
  await user.clear(amount);
  await user.type(amount, '400');
  await user.click(screen.getByRole('button', { name: 'Save ₹400' }));
  expect(await screen.findByText(/paid you ₹100 more than this bill now needs/)).toBeDefined();
  await user.click(screen.getByLabelText('Use for another bill'));
  await user.click(screen.getByRole('button', { name: 'Save' }));

  await waitFor(() => expect(window.location.pathname).toBe('/'));
  expect(await getRahul()).toMatchObject({ owedToMe: 250, iOwe: 250 });
});
