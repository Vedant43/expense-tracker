import { randomUUID } from 'node:crypto';
import { expect, it } from 'vitest';
import type { History, HomeSummary, PersonDetails, Refund } from '../../src/shared/api.ts';
import { useSignedInUser } from '../support/signedInApp.ts';

const signedInUser = useSignedInUser();

const newRefund = (billId: string, amount: number, changes: Partial<Refund> = {}) => ({
  id: randomUUID(),
  billId,
  happenedAt: '2026-01-31T23:40:00',
  amount,
  receivedBy: 'me',
  accountId: signedInUser().idOf('SBI'),
  shareReductions: [{ person: 'me', amount }],
  choices: [],
  ...changes,
});
const save = async (refund: ReturnType<typeof newRefund>) =>
  (await signedInUser().request('PUT', '/api/refunds', refund)).status;

it('lowers the cost in the month of the expense, and the money arrives later', async () => {
  const me = signedInUser();
  const shoes = await me.save(
    me.coffee({ amount: 2000, description: 'Shoes', happenedAt: '2025-05-10T10:00:00' }),
  );
  const refund = newRefund(shoes.id, 500, { happenedAt: '2025-06-02T10:00:00' });
  expect(await save(refund)).toBe(204);
  expect(await save(refund)).toBe(204); // The same request sent twice counts once.

  const may = await me.get<HomeSummary>('/api/home?month=2025-05');
  expect(may).toMatchObject({ spending: 1500, netCashFlow: -2000, costs: { [shoes.id]: 1500 } });
  const june = await me.get<HomeSummary>('/api/home?month=2025-06');
  expect(june).toMatchObject({ spending: 0, moneyIn: 0, netCashFlow: 500 });
  const history = await me.get<History>('/api/entries?month=2025-06');
  expect(history.refunds).toMatchObject([{ amount: 500, expense: { description: 'Shoes' } }]);

  // The rest of the refund cannot be more than what is left.
  const problem = await me.getProblem('PUT', '/api/refunds', newRefund(shoes.id, 1600));
  expect(problem).toMatchObject({ code: 'BAD_REFUND' });
  const smaller = { ...shoes, amount: 400 };
  expect(await me.getProblem('PUT', '/api/entries', smaller)).toMatchObject({ code: 'BAD_REFUND' });
  const path = `/api/entries/expense/${shoes.id}?version=1`;
  expect(await me.getProblem('DELETE', path)).toMatchObject({ code: 'REFUNDED' });

  await me.request('DELETE', `/api/refunds/${refund.id}`);
  expect(await me.get(`/api/refunds?bill=${shoes.id}`)).toEqual([]);
});

it('asks about a share that was already paid when a shared bill is refunded', async () => {
  const me = signedInUser();
  const friend = await me.addPerson('Rahul');
  const bill = await me.save(
    me.coffee({
      amount: 600,
      split: [
        { person: 'me', share: 300, paid: 600 },
        { person: friend, share: 300, paid: 0 },
      ],
    }),
  );
  await me.request('PUT', '/api/settlements', {
    type: 'payment',
    id: randomUUID(),
    happenedAt: '2026-01-31T23:35:00',
    personId: friend,
    direction: 'received',
    accountId: me.idOf('SBI'),
    amount: 300,
    allocations: [{ kind: 'bill', id: bill.id, amount: 300 }],
  });

  const refund = newRefund(bill.id, 200, {
    shareReductions: [
      { person: 'me', amount: 100 },
      { person: friend, amount: 100 },
    ],
  });
  const question = await me.getProblem('PUT', '/api/refunds', refund);
  expect(question.overpayments).toMatchObject([{ personId: friend, amount: 100 }]);
  expect(await save({ ...refund, choices: [{ personId: friend, kind: 'credit' }] as never })).toBe(
    204,
  );
  expect(await me.get<PersonDetails>(`/api/people/${friend}`)).toMatchObject({ iOwe: 100 });
});
