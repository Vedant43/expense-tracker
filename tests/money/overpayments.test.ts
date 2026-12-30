import { describe, expect, it } from 'vitest';
import {
  balances,
  checkLedger,
  credits,
  deleteBill,
  ME,
  month,
  overpayments,
  report,
  resolveOverpayment,
  type Resolution,
} from '../../src/money/index.ts';
import { bill, ledger, rows, settle, TODAY } from './helpers.ts';

describe('resolveOverpayment', () => {
  // Rahul paid ₹300 for the dinner, but his share is now ₹200.
  const book = ledger({
    bills: [
      bill('dinner', '2025-12-20', 'dinner', { [ME]: 400, rahul: 200 }, { [ME]: 600 }),
      bill('lunch', '2025-12-28', 'dinner', { [ME]: 150, rahul: 150 }, { [ME]: 300 }),
    ],
    settlements: [
      settle('first', '2026-01-01', 'rahul', 'received', 240, { dinner: 240 }),
      settle('second', '2026-01-02', 'rahul', 'received', 60, { dinner: 60 }),
    ],
  });
  const overpayment = overpayments(book)[0]!;

  function resolve(choice: Resolution) {
    const resolved = resolveOverpayment(book, overpayment, choice);
    expect(overpayments(resolved)).toEqual([]);
    expect(checkLedger(resolved, TODAY)).toEqual([]);
    // The original payments keep their amounts whatever is chosen.
    expect(resolved.settlements.slice(0, 2).map((item) => item.amount)).toEqual([240, 60]);
    return resolved;
  }

  it('can keep the money as credit', () => {
    const resolved = resolve({ kind: 'credit' });
    expect(balances(resolved).total).toEqual({ owedToMe: 150, iOwe: 100 });
    expect(credits(resolved).map((credit) => credit.amount)).toEqual([-40, -60]);
  });

  it('can record the money as returned', () => {
    const resolved = resolve({
      kind: 'returned',
      date: '2026-02-01',
      accountId: 'cash',
      ids: ['return-1', 'return-2'],
    });
    expect(balances(resolved).total).toEqual({ owedToMe: 150, iOwe: 0 });
    expect(report(resolved, month('2026-02'))).toMatchObject({ cashOut: 100, spending: 0 });
  });

  it('can move the money to another open bill', () => {
    const resolved = resolve({ kind: 'move', toBillId: 'lunch' });
    expect(balances(resolved).total).toEqual({ owedToMe: 50, iOwe: 0 });
  });

  it('cannot move it to a bill without enough open', () => {
    const lunchPayment = settle('third', '2026-01-03', 'rahul', 'received', 100, { lunch: 100 });
    const partlyPaid = { ...book, settlements: [...book.settlements, lunchPayment] };
    expect(() =>
      resolveOverpayment(partlyPaid, overpayment, { kind: 'move', toBillId: 'lunch' }),
    ).toThrow('only ₹50 open');
  });

  it('works when I am the one who overpaid', () => {
    const movie = ledger({
      bills: [bill('movie', '2026-01-01', 'movies', { [ME]: 200 }, { rahul: 200 })],
      settlements: [settle('payment', '2026-01-02', 'rahul', 'paid', 250, { movie: 250 })],
    });
    const mine = overpayments(movie)[0]!;
    expect(mine).toMatchObject({ amount: 50, paidBy: 'me' });
    const resolved = resolveOverpayment(movie, mine, { kind: 'credit' });
    expect(balances(resolved).total).toEqual({ owedToMe: 50, iOwe: 0 });
  });
});

it('finds an overpayment when a refund arrives after everyone has settled', () => {
  const book = ledger({
    bills: [bill('dinner', '2026-01-01', 'dinner', { [ME]: 300, rahul: 300 }, { [ME]: 600 })],
    settlements: [settle('payment', '2026-01-02', 'rahul', 'received', 300, { dinner: 300 })],
    refunds: [
      {
        id: 'refund',
        billId: 'dinner',
        date: '2026-01-03',
        amount: 200,
        receivedBy: ME,
        accountId: 'sbi',
        shareReductions: rows({ [ME]: 100, rahul: 100 }),
      },
    ],
  });
  expect(overpayments(book)).toEqual([
    { billId: 'dinner', person: 'rahul', amount: 100, paidBy: 'them' },
  ]);
});

describe('deleteBill', () => {
  const book = ledger({
    bills: [bill('dinner', '2026-01-01', 'dinner', { [ME]: 300, rahul: 300 }, { [ME]: 600 })],
    settlements: [settle('payment', '2026-01-02', 'rahul', 'received', 300, { dinner: 300 })],
  });

  it('requires a decision about money already repaid', () => {
    const options = { confirmLinked: true, resolutions: new Map<string, Resolution>() };
    expect(() => deleteBill(book, 'dinner', options)).toThrow('₹300 already repaid');
  });

  it('keeps the payment', () => {
    const resolutions = new Map<string, Resolution>([['rahul', { kind: 'credit' }]]);
    const remaining = deleteBill(book, 'dinner', { confirmLinked: true, resolutions });
    expect(checkLedger(remaining, TODAY)).toEqual([]);
    expect(remaining.bills).toEqual([]);
    expect(remaining.settlements).toHaveLength(1);
    expect(balances(remaining).total).toEqual({ owedToMe: 0, iOwe: 300 });
  });
});
