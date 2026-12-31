// @vitest-environment jsdom
import { screen, waitFor } from '@testing-library/react';
import { beforeAll, expect, it } from 'vitest';
import { renderApp } from '../support/renderApp.tsx';
import { findSavedEntries, useSignedInUser } from '../support/signedInApp.ts';

const signedInUser = useSignedInUser();
let rahul: string;
beforeAll(async () => {
  rahul = await signedInUser().addPerson('Rahul');
});

const save = () => screen.getByRole('button', { name: /^Save/ });

const isPeopleOpen = () => screen.getByText('With people').closest('details')?.open;

/** Opens a new expense called `description` and chooses Coffee. */
async function startExpense(description: string) {
  const user = renderApp(signedInUser(), '/new/expense');
  await user.type(await screen.findByLabelText('Amount'), '900');
  await user.click(screen.getByLabelText('Food & Drinks'));
  await user.click(screen.getByLabelText('Coffee'));
  await user.type(screen.getByLabelText('Description'), description);
  expect(isPeopleOpen()).toBe(false);
  await user.click(screen.getByText('With people'));
  expect(isPeopleOpen()).toBe(true);
  return user;
}

it('splits a bill with somebody new, and says who will owe what', async () => {
  const user = await startExpense('Team dinner');
  await user.click(screen.getByLabelText('Rahul'));
  expect(screen.getByText(/nobody owes anything/)).toBeDefined();

  await user.click(screen.getByRole('button', { name: 'Someone new' }));
  await user.type(screen.getByLabelText('Name'), 'Aman{Enter}');
  await screen.findByLabelText('Aman');
  await user.click(screen.getByLabelText('Someone covered'));
  expect(screen.getByText('Rahul owes you ₹300.')).toBeDefined();
  expect(screen.getByText('Aman owes you ₹300.')).toBeDefined();

  // Equal shares follow the amount.
  await user.type(screen.getByLabelText('Amount'), '{Backspace}1');
  expect(screen.getByLabelText<HTMLInputElement>('Me: share').value).toBe('301');

  await user.click(save());
  await waitFor(() => expect(window.location.pathname).toBe('/'));
  const [saved] = await findSavedEntries(signedInUser(), 'Team dinner');
  expect(saved).toMatchObject({
    amount: 901,
    split: [
      { person: 'me', share: 301, paid: 901 },
      { person: rahul, share: 300, paid: 0 },
      { share: 300, paid: 0 },
    ],
  });
});

it('asks for no account when somebody else paid, and warns when shares do not add up', async () => {
  const user = await startExpense('Rahul paid');
  await user.click(screen.getByLabelText('Rahul'));
  await user.click(screen.getByLabelText('Someone covered'));
  await user.click(screen.getByRole('button', { name: 'Rahul' }));
  expect(screen.getByText('You owe Rahul ₹450.')).toBeDefined();
  expect(screen.queryByLabelText('Paid from')).toBeNull();

  const myShare = screen.getByLabelText('Me: share');
  await user.clear(myShare);
  await user.type(myShare, '400');
  expect(screen.getByText('Shares add up to ₹850, not ₹900.')).toBeDefined();
  await user.click(screen.getByRole('button', { name: 'Make shares equal' }));

  await user.click(save());
  await waitFor(() => expect(window.location.pathname).toBe('/'));
  const [saved] = await findSavedEntries(signedInUser(), 'Rahul paid');
  expect(saved).toMatchObject({ accountId: null });
});

it('records a treat from somebody, without losing what was typed', async () => {
  const user = await startExpense('Birthday coffee');
  await user.click(screen.getByLabelText('Rahul'));
  await user.click(screen.getByLabelText('Their treat'));
  expect(screen.getByLabelText<HTMLSelectElement>('Treated by').value).toBe(rahul);
  await user.clear(screen.getByLabelText('Amount'));

  await user.click(save());
  await waitFor(() => expect(window.location.pathname).toBe('/'));
  const [saved] = await findSavedEntries(signedInUser(), 'Birthday coffee');
  expect(saved).toMatchObject({ type: 'treat', giverId: rahul, amount: null });
});

it('shows my treat again when it is edited', async () => {
  const me = signedInUser();
  const split = [
    { person: 'me', share: 80, paid: 80 },
    { person: rahul, share: 0, paid: 0 },
  ];
  const { id } = await me.save(me.coffee({ amount: 80, split }));
  renderApp(me, `/entries/expense/${id}`);
  expect((await screen.findByLabelText<HTMLInputElement>('My treat')).checked).toBe(true);
  expect(screen.queryByLabelText('Their treat')).toBeNull();
  expect(isPeopleOpen()).toBe(true);
});
