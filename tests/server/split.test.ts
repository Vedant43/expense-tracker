import { beforeAll, expect, it } from 'vitest';
import type { ExpenseEntry, HomeSummary } from '../../src/shared/api.ts';
import { useSignedInUser } from '../support/signedInApp.ts';

const signedInUser = useSignedInUser();
let rahul: string;
let aman: string;
beforeAll(async () => {
  rahul = await signedInUser().addPerson('Rahul');
  aman = await signedInUser().addPerson('Aman');
});

/** ₹900 for three, all paid by me. */
const dinner = (changes: Partial<ExpenseEntry> = {}) =>
  signedInUser().coffee({
    amount: 900,
    split: [
      { person: 'me', share: 300, paid: 900 },
      { person: rahul, share: 300, paid: 0 },
      { person: aman, share: 300, paid: 0 },
    ],
    ...changes,
  });

it('counts only my share as spending, and shows who owes what', async () => {
  const me = signedInUser();
  const saved = await me.save(dinner({ happenedAt: '2025-03-05T20:00:00' }));
  expect(await me.get(`/api/entries/expense/${saved.id}`)).toEqual(saved);

  // Rahul pays ₹250 for my ticket.
  const ticket = await me.save(
    dinner({
      happenedAt: '2025-03-06T20:00:00',
      amount: 500,
      accountId: null,
      split: [
        { person: rahul, share: 250, paid: 500 },
        { person: 'me', share: 250, paid: 0 },
      ],
    }),
  );
  expect(await me.get(`/api/entries/expense/${ticket.id}`)).toEqual(ticket);

  const home = await me.get<HomeSummary>('/api/home?month=2025-03');
  expect(home).toMatchObject({ spending: 550, netCashFlow: -900, owedToMe: 600, iOwe: 250 });
});

it('changes a split into an expense with companions, without leaving a debt', async () => {
  const me = signedInUser();
  const before = await me.get<HomeSummary>('/api/home');
  const saved = await me.save(dinner());
  const companions = [aman, rahul].sort();
  const edited = await me.save({ ...saved, amount: 300, split: null, companions });
  expect(await me.get(`/api/entries/expense/${saved.id}`)).toEqual(edited);
  const after = await me.get<HomeSummary>('/api/home');
  expect(after).toMatchObject({ owedToMe: before.owedToMe, iOwe: before.iOwe });
});

it.each<[string, () => Partial<ExpenseEntry>, string]>([
  ['shares that do not add up', () => ({ amount: 1000 }), 'split'],
  ['no account when I paid', () => ({ accountId: null }), 'accountId'],
  [
    'a split without me',
    () => ({
      split: [
        { person: rahul, share: 450, paid: 900 },
        { person: aman, share: 450, paid: 0 },
      ],
    }),
    'split',
  ],
  [
    'the same person twice',
    () => ({
      split: [
        { person: 'me', share: 300, paid: 900 },
        { person: rahul, share: 300, paid: 0 },
        { person: rahul, share: 300, paid: 0 },
      ],
    }),
    'split',
  ],
  [
    'somebody who is not in my list',
    () => ({ split: null, companions: [crypto.randomUUID()] }),
    'people',
  ],
])('refuses %s', async (_name, changes, field) => {
  const problem = await signedInUser().getProblem('PUT', '/api/entries', dinner(changes()));
  expect(problem).toMatchObject({ status: 400, field });
});

it('counts a treat as a visit that cost me nothing', async () => {
  const me = signedInUser();
  const saved = await me.save(me.treat(rahul, { happenedAt: '2025-04-02T10:00:00' }));
  expect(await me.get(`/api/entries/treat/${saved.id}`)).toEqual(saved);
  expect((await me.save({ ...saved, amount: 150 })).version).toBe(2);

  const home = await me.get<HomeSummary>('/api/home?month=2025-04');
  expect(home).toMatchObject({ spending: 0, netCashFlow: 0 });
  expect(home.entries).toHaveLength(1);

  const problem = await me.getProblem('PUT', '/api/entries', me.treat(''));
  expect(problem).toMatchObject({ status: 400, field: 'giverId' });
});
