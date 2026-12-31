import { expect, it } from 'vitest';
import type { Insights } from '../../src/shared/api.ts';
import { useSignedInUser } from '../support/signedInApp.ts';

const signedInUser = useSignedInUser();

it('returns what each expense really cost, only from the chosen dates', async () => {
  const me = signedInUser();
  const friend = await me.addPerson('Rahul');
  const clothing = me.idOf('expense:Clothing');
  const at = (day: string) => `2025-03-${day}T23:59:00`;
  await me.save(me.coffee({ happenedAt: at('09') }));
  const shared = await me.save(
    me.coffee({
      happenedAt: at('10'),
      amount: 600,
      otherCategories: [{ subcategoryId: clothing, amount: 200 }],
      split: [
        { person: 'me', share: 300, paid: 600 },
        { person: friend, share: 300, paid: 0 },
      ],
    }),
  );
  const treat = await me.save(me.treat(friend, { happenedAt: at('11'), amount: 150 }));
  const pay = await me.save(me.salary({ happenedAt: at('11') }));
  const saved = await me.save(me.savings({ happenedAt: at('12') }));
  await me.save(me.coffee({ happenedAt: at('13') }));

  const coffee = me.idOf('expense:Coffee');
  expect(await me.get<Insights>('/api/insights?from=2025-03-10&to=2025-03-12')).toEqual({
    spending: [
      { entry: treat, parts: [{ subcategoryId: coffee, amount: 0 }] },
      {
        entry: shared,
        parts: [
          { subcategoryId: coffee, amount: 200 },
          { subcategoryId: clothing, amount: 100 },
        ],
      },
    ],
    moneyIn: [pay],
    savings: [saved],
  });
  const backwards = '/api/insights?from=2025-03-12&to=2025-03-10';
  expect((await me.getProblem('GET', backwards)).status).toBe(404);
});
