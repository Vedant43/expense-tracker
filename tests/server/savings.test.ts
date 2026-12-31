import { expect, it } from 'vitest';
import type { HomeSummary, SavingsEntry } from '../../src/shared/api.ts';
import { useSignedInUser } from '../support/signedInApp.ts';

const signedInUser = useSignedInUser();

it.each<[string, () => Partial<SavingsEntry>, Partial<HomeSummary>]>([
  ['2025-01', () => ({ how: 'in_place' }), { netContributions: 5000, netCashFlow: 0 }],
  [
    '2025-02',
    () => ({ how: 'across', toAccountId: signedInUser().idOf('PNB') }),
    { netContributions: 5000, netCashFlow: 0 },
  ],
  ['2025-03', () => ({ how: 'external' }), { netContributions: 5000, netCashFlow: -5000 }],
  [
    '2025-04',
    () => ({ how: 'external', direction: 'withdraw' }),
    { netContributions: -5000, netCashFlow: 5000 },
  ],
])('in %s, counts savings apart from spending and Money In', async (month, changes, totals) => {
  const me = signedInUser();
  const saved = await me.save(me.savings({ happenedAt: `${month}-10T10:00:00`, ...changes() }));
  expect(await me.get(`/api/entries/savings/${saved.id}`)).toEqual(saved);
  expect((await me.save({ ...saved, description: 'Renamed' })).version).toBe(2);

  const home = await me.get<HomeSummary>(`/api/home?month=${month}`);
  expect(home).toMatchObject({ spending: 0, moneyIn: 0, ...totals });
});

it.each<[string, () => Partial<SavingsEntry>, string]>([
  ['no second account', () => ({ how: 'across' }), 'toAccountId'],
  [
    'the same account twice',
    () => ({ how: 'across', toAccountId: signedInUser().idOf('SBI') }),
    'toAccountId',
  ],
  [
    'an expense subcategory',
    () => ({ subcategoryId: signedInUser().idOf('expense:Coffee') }),
    'subcategoryId',
  ],
])('refuses %s', async (_name, changes, field) => {
  const me = signedInUser();
  const problem = await me.getProblem('PUT', '/api/entries', me.savings(changes()));
  expect(problem).toMatchObject({ status: 400, field });
});
