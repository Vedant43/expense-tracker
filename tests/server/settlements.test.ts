import { randomUUID } from 'node:crypto';
import { beforeEach, expect, it } from 'vitest';
import type {
  ExpenseEntry,
  HomeSummary,
  Payment,
  PersonDetails,
  Settlement,
} from '../../src/shared/api.ts';
import { useSignedInUser } from '../support/signedInApp.ts';

const signedInUser = useSignedInUser();
let friend: string;
beforeEach(async () => {
  friend = await signedInUser().addPerson(`Friend ${randomUUID()}`);
});

/** A bill shared with the friend. Whoever does not pay owes their share. */
const shareBill = (
  paidBy: 'me' | 'friend',
  amount: number,
  changes: Partial<ExpenseEntry> = {},
) => {
  const me = signedInUser();
  const half = amount / 2;
  const iPaid = paidBy === 'me';
  return me.save(
    me.coffee({
      amount,
      accountId: iPaid ? me.idOf('SBI') : null,
      split: [
        { person: 'me', share: half, paid: iPaid ? amount : 0 },
        { person: friend, share: half, paid: iPaid ? 0 : amount },
      ],
      ...changes,
    }),
  );
};

const newBase = () => ({ id: randomUUID(), happenedAt: '2026-01-31T23:45:00', personId: friend });

const payment = (amount: number, changes: Partial<Payment> = {}): Payment => ({
  ...newBase(),
  type: 'payment',
  direction: 'received',
  accountId: signedInUser().idOf('SBI'),
  amount,
  allocations: [],
  ...changes,
});
const forBill = (id: string, amount: number) => ({ kind: 'bill' as const, id, amount });

const settle = async (settlement: Settlement) => {
  const response = await signedInUser().request('PUT', '/api/settlements', settlement);
  expect(response.status).toBe(204);
};
const refusal = (settlement: Settlement) =>
  signedInUser().getProblem('PUT', '/api/settlements', settlement);
const getFriend = () => signedInUser().get<PersonDetails>(`/api/people/${friend}`);

it('closes a bill in parts, without counting as Money In or spending', async () => {
  const me = signedInUser();
  const bill = await shareBill('me', 600, { happenedAt: '2025-11-10T20:00:00' });
  const first = payment(100, {
    allocations: [forBill(bill.id, 100)],
    happenedAt: '2025-12-05T10:00:00',
  });
  await settle(first);
  await settle(first); // The same request sent twice counts once.
  expect(await getFriend()).toMatchObject({ owedToMe: 200, settlements: [first] });

  await settle(payment(200, { allocations: [forBill(bill.id, 200)] }));
  expect(await getFriend()).toMatchObject({ owedToMe: 0, openItems: [] });

  const november = await me.get<HomeSummary>('/api/home?month=2025-11');
  expect(november).toMatchObject({ spending: 300, netCashFlow: -600 });
  const december = await me.get<HomeSummary>('/api/home?month=2025-12');
  expect(december).toMatchObject({ spending: 0, moneyIn: 0, netCashFlow: 100 });
});

it('keeps extra money as credit, until it is paid back', async () => {
  const bill = await shareBill('me', 200);
  const received = payment(150, { allocations: [forBill(bill.id, 100)] });
  await settle(received);
  expect(await getFriend()).toMatchObject({
    iOwe: 50,
    openItems: [{ kind: 'credit', id: received.id, outstanding: -50 }],
  });

  const paidBack = (amount: number) =>
    payment(amount, {
      direction: 'paid',
      allocations: [{ kind: 'credit', id: received.id, amount }],
    });
  expect(await refusal(paidBack(60))).toMatchObject({ code: 'BAD_SETTLEMENT' });
  await settle(paidBack(50));
  expect(await getFriend()).toMatchObject({ iOwe: 0, openItems: [] });

  const path = `/api/settlements/payment/${received.id}`;
  expect(await signedInUser().getProblem('DELETE', path)).toMatchObject({ code: 'CREDIT_USED' });
});

it('uses credit for a later bill, but never more than there is', async () => {
  const me = signedInUser();
  const received = payment(150);
  await settle(received);
  const bill = await shareBill('me', 600);
  const use = (amount: number) => ({ allocations: [forBill(bill.id, amount)] });
  const path = `/api/settlements/payment/${received.id}/allocations`;

  expect(await me.getProblem('PUT', path, use(200))).toMatchObject({ code: 'BAD_SETTLEMENT' });
  await me.request('PUT', path, use(150));
  await me.request('PUT', path, use(150));
  expect(await getFriend()).toMatchObject({ owedToMe: 150, iOwe: 0 });
});

it('sets off bills in opposite directions', async () => {
  const theirs = await shareBill('me', 600);
  const mine = await shareBill('friend', 500);
  const setOff = (theyOweMe: number, iOweThem: number): Settlement => ({
    ...newBase(),
    type: 'set_off',
    theyOweMe: [{ billId: theirs.id, amount: theyOweMe }],
    iOweThem: [{ billId: mine.id, amount: iOweThem }],
  });
  expect(await refusal(setOff(250, 200))).toMatchObject({ code: 'BAD_SETTLEMENT' });
  await settle(setOff(250, 250));
  expect(await getFriend()).toMatchObject({ owedToMe: 50, iOwe: 0 });
});

it('adds a forgiven debt to my spending in the month of the bill', async () => {
  const me = signedInUser();
  const bill = await shareBill('me', 400, { happenedAt: '2025-08-10T20:00:00' });
  await settle({ ...newBase(), type: 'forgiveness', billId: bill.id, amount: 200 });
  expect(await getFriend()).toMatchObject({ owedToMe: 0 });
  const august = await me.get<HomeSummary>('/api/home?month=2025-08');
  expect(august).toMatchObject({ spending: 400 });
});

it('refuses to settle more than is left on a bill', async () => {
  const bill = await shareBill('me', 200);
  const tooMuch = payment(150, { allocations: [forBill(bill.id, 150)] });
  expect(await refusal(tooMuch)).toMatchObject({ field: 'allocations' });
  const overAllocated = payment(50, { allocations: [forBill(bill.id, 100)] });
  expect(await refusal(overAllocated)).toMatchObject({ field: 'allocations' });
});

it('settles a debt once when two devices try together', async () => {
  const bill = await shareBill('me', 200);
  const pay = () =>
    signedInUser().request(
      'PUT',
      '/api/settlements',
      payment(100, { allocations: [forBill(bill.id, 100)] }),
    );
  const statuses = (await Promise.all([pay(), pay()])).map((response) => response.status);
  expect(statuses.sort()).toEqual([204, 400]);
});

it.each(['credit', 'returned', 'move'] as const)(
  'asks what happened to extra money after an edit: %s',
  async (kind) => {
    const me = signedInUser();
    const bill = await shareBill('me', 600);
    const received = payment(300, { allocations: [forBill(bill.id, 300)] });
    await settle(received);
    const other = await shareBill('me', 400);

    const entry = {
      ...bill,
      split: [
        { person: 'me', share: 400, paid: 600 },
        { person: friend, share: 200, paid: 0 },
      ],
    };
    const question = await me.getProblem('PUT', '/api/entries', entry);
    expect(question).toMatchObject({
      code: 'OVERPAID',
      overpayments: [{ personId: friend, amount: 100, paidBy: 'them', openBills: [other] }],
    });

    const choice = {
      personId: friend,
      kind,
      ...(kind === 'returned' && { accountId: me.idOf('PNB') }),
      ...(kind === 'move' && { toBillId: other.id }),
    };
    const answer = { entry, choices: [choice] };
    expect((await me.request('PUT', '/api/entries/overpaid', answer)).status).toBe(200);
    // Sending the same answer twice changes nothing more.
    expect((await me.request('PUT', '/api/entries/overpaid', answer)).status).toBe(200);

    const { owedToMe, iOwe, settlements } = await getFriend();
    const expected = {
      credit: { owedToMe: 200, iOwe: 100 },
      returned: { owedToMe: 200, iOwe: 0 },
      move: { owedToMe: 100, iOwe: 0 },
    };
    expect({ owedToMe, iOwe }).toEqual(expected[kind]);
    expect(settlements).toHaveLength(kind === 'returned' ? 2 : 1);
    expect(settlements).toContainEqual(expect.objectContaining({ id: received.id, amount: 300 }));
  },
);

it('protects a settled bill until the payment is deleted', async () => {
  const me = signedInUser();
  const bill = await shareBill('me', 200);
  const received = payment(100, { allocations: [forBill(bill.id, 100)] });
  await settle(received);

  const smaller = { ...bill, amount: 100, split: null };
  expect(await me.getProblem('PUT', '/api/entries', smaller)).toMatchObject({ code: 'OVERPAID' });
  const path = `/api/entries/expense/${bill.id}?version=1`;
  expect(await me.getProblem('DELETE', path)).toMatchObject({ code: 'SETTLED' });
  // Details that do not change the debt can still be edited.
  expect((await me.save({ ...bill, description: 'Renamed' })).version).toBe(2);

  await me.request('DELETE', `/api/settlements/payment/${received.id}`);
  expect(await getFriend()).toMatchObject({ owedToMe: 100, settlements: [] });
});
