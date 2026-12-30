import { describe, expect, it } from 'vitest';
import {
  balances,
  loanProgress,
  ME,
  month,
  mySpendingByLine,
  report,
  visits,
  type Ledger,
} from '../../src/money/index.ts';
import { bill, ledger, outing, rows, settle } from './helpers.ts';

interface Example {
  name: string;
  shares: Record<string, number>;
  paid: Record<string, number>;
  spending: number;
  cashOut: number;
  owedToMe?: number;
  iOwe?: number;
}

describe('the examples in PRODUCT.md', () => {
  it.each<Example>([
    {
      name: 'coffee for myself',
      shares: { [ME]: 30 },
      paid: { [ME]: 30 },
      spending: 30,
      cashOut: 30,
    },
    {
      name: "my cousin's tea as a treat",
      shares: { [ME]: 40, cousin: 0 },
      paid: { [ME]: 40 },
      spending: 40,
      cashOut: 40,
    },
    {
      name: 'I pay the full bill for three',
      shares: { [ME]: 300, rahul: 300, priya: 300 },
      paid: { [ME]: 900 },
      spending: 300,
      cashOut: 900,
      owedToMe: 600,
    },
    {
      name: 'a friend advances my ticket',
      shares: { [ME]: 250 },
      paid: { rahul: 250 },
      spending: 250,
      cashOut: 0,
      iOwe: 250,
    },
    {
      name: 'I treat one person in a group of three',
      shares: { [ME]: 600, cousin: 0, rahul: 300 },
      paid: { [ME]: 900 },
      spending: 600,
      cashOut: 900,
      owedToMe: 300,
    },
  ])('$name', ({ shares, paid, spending, cashOut, owedToMe = 0, iOwe = 0 }) => {
    const book = ledger({ bills: [bill('bill', '2026-01-01', 'dinner', shares, paid)] });
    expect(report(book)).toMatchObject({ spending, cashOut });
    expect(balances(book).total).toEqual({ owedToMe, iOwe });
  });
});

it('counts a treat of unknown value as a visit', () => {
  const book = ledger({
    treats: [
      { id: 'treat', date: '2026-01-01', giver: 'cousin', subcategoryId: 'coffee', value: null },
    ],
  });
  expect(visits(book, 'coffee')).toEqual({ count: 1, spent: 0 });
  expect(report(book)).toMatchObject({ spending: 0, cashOut: 0 });
});

describe('bills with several categories', () => {
  const myParts = (book: Ledger) =>
    mySpendingByLine(book, book.bills[0]!).map((line) => line.amount);

  it('spreads my share in proportion, or as I choose', () => {
    expect(myParts(ledger({ bills: [outing()] }))).toEqual([200, 100]);
    expect(myParts(ledger({ bills: [outing({ food: 300, film: 0 })] }))).toEqual([300, 0]);
  });

  it('takes a refund off the category it belongs to', () => {
    const book = ledger({
      bills: [outing()],
      refunds: [
        {
          id: 'refund',
          billId: 'outing',
          lineId: 'film',
          date: '2026-01-02',
          amount: 300,
          receivedBy: ME,
          accountId: 'sbi',
          shareReductions: rows({ [ME]: 100, rahul: 100, priya: 100 }),
        },
      ],
    });
    expect(myParts(book)).toEqual([200, 0]);
    expect(balances(book).total.owedToMe).toBe(400);
  });
});

it('adds a forgiven debt to my spending in the original month', () => {
  const book = ledger({
    bills: [bill('dinner', '2025-12-20', 'dinner', { [ME]: 300, rahul: 300 }, { [ME]: 600 })],
    settlements: [settle('part', '2026-01-02', 'rahul', 'received', 100, { dinner: 100 })],
    forgiven: [
      { id: 'forgiven', date: '2026-03-01', billId: 'dinner', person: 'rahul', amount: 200 },
    ],
  });
  expect(report(book, month('2025-12')).spending).toBe(500);
  expect(report(book, month('2026-03'))).toMatchObject({ spending: 0, cashIn: 0, cashOut: 0 });
  expect(balances(book).total).toEqual({ owedToMe: 0, iOwe: 0 });
});

describe('savings', () => {
  const base = { date: '2026-01-01', subcategoryId: 'general', accountId: 'sbi' };

  it('earmarks in place without cash, and a release reverses it', () => {
    const book = ledger({
      savings: [
        { ...base, id: 'add', how: 'in_place', direction: 'add', amount: 1000 },
        { ...base, id: 'release', how: 'in_place', direction: 'withdraw', amount: 400 },
      ],
    });
    expect(report(book)).toMatchObject({ netContributions: 600, cashIn: 0, cashOut: 0 });
  });

  it('never counts a withdrawal as earnings, even above what was recorded', () => {
    const book = ledger({
      savings: [
        { ...base, id: 'invest', how: 'external', direction: 'add', amount: 5000 },
        { ...base, id: 'withdraw', how: 'external', direction: 'withdraw', amount: 7000 },
      ],
    });
    expect(report(book)).toMatchObject({
      netContributions: -2000,
      netCashFlow: 2000,
      spending: 0,
      moneyIn: 0,
    });
  });
});

it('counts installments paid before the app for progress only', () => {
  const installment = bill('installment', '2026-01-05', 'emi', { [ME]: 2000 }, { [ME]: 2000 });
  const book = ledger({
    loans: [{ id: 'phone', name: 'Phone', totalInstallments: 10, installmentsPaidBefore: 4 }],
    bills: [{ ...installment, loanId: 'phone' }],
  });
  expect(loanProgress(book, 'phone')).toEqual({
    installmentsPaid: 5,
    totalInstallments: 10,
    spentSoFar: 2000,
  });
});
