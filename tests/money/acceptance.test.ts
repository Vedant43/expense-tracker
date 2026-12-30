import { describe, expect, it } from 'vitest';
import {
  balances,
  billSummary,
  cashMovements,
  checkLedger,
  loanProgress,
  ME,
  month,
  overpayments,
  report,
  resolveOverpayment,
  visits,
} from '../../src/money/index.ts';
import { bill, ledger, settle, TODAY } from './helpers.ts';

/** The numbered acceptance checks from PRODUCT.md. Check 8 is about access, not money. */
describe('acceptance checks', () => {
  const dinner = bill(
    'dinner',
    '2025-12-20',
    'dinner',
    { [ME]: 300, rahul: 300, priya: 300 },
    { [ME]: 900 },
  );

  it('1: repayments arrive in January without changing December', () => {
    const book = ledger({
      bills: [dinner],
      settlements: [
        settle('s1', '2026-01-05', 'rahul', 'received', 100, { dinner: 100 }),
        settle('s2', '2026-01-19', 'rahul', 'received', 200, { dinner: 200 }),
      ],
    });
    expect(checkLedger(book, TODAY)).toEqual([]);
    expect(report(book, month('2025-12'))).toMatchObject({
      spending: 300,
      cashOut: 900,
      cashIn: 0,
    });
    expect(report(book, month('2026-01'))).toMatchObject({ spending: 0, cashIn: 300, moneyIn: 0 });
    expect(balances(book).byPerson.get('rahul')).toBeUndefined();
    expect(balances(book).byPerson.get('priya')).toEqual({ owedToMe: 300, iOwe: 0 });
    expect(billSummary(book, dinner)).toMatchObject({
      myPayment: 900,
      receivedBack: 300,
      netCashPaid: 600,
    });
  });

  it('2: a mixed period adds up', () => {
    const book = ledger({
      bills: [dinner, bill('movie', '2025-12-21', 'movies', { [ME]: 250 }, { rahul: 250 })],
      treats: [
        { id: 't', date: '2025-12-22', giver: 'cousin', subcategoryId: 'coffee', value: 150 },
      ],
      settlements: [
        settle('s1', '2025-12-23', 'priya', 'received', 300, { dinner: 300 }),
        settle('s2', '2025-12-24', 'rahul', 'paid', 250, { movie: 250 }),
      ],
    });
    expect(checkLedger(book, TODAY)).toEqual([]);
    expect(report(book)).toMatchObject({ spending: 550, netCashFlow: -850, moneyIn: 0 });
    expect(balances(book).total).toEqual({ owedToMe: 300, iOwe: 0 });
    expect(visits(book, 'coffee')).toEqual({ count: 1, spent: 0 });
  });

  it('3: saving into another account is one contribution and no cash flow', () => {
    const book = ledger({
      savings: [
        {
          id: 'v',
          date: '2026-01-02',
          direction: 'add',
          subcategoryId: 'general',
          amount: 5000,
          how: 'across',
          accountId: 'sbi',
          toAccountId: 'pnb',
        },
      ],
    });
    expect(checkLedger(book, TODAY)).toEqual([]);
    expect(report(book)).toMatchObject({
      netContributions: 5000,
      spending: 0,
      netCashFlow: 0,
      cashIn: 0,
      cashOut: 0,
    });
    expect(cashMovements(book).map((m) => [m.accountId, m.amount])).toEqual([
      ['sbi', -5000],
      ['pnb', 5000],
    ]);
  });

  it('4: a refund corrects the original month and arrives in its own', () => {
    const book = ledger({
      bills: [bill('shoes', '2025-12-10', 'footwear', { [ME]: 2000 }, { [ME]: 2000 })],
      refunds: [
        {
          id: 'r',
          billId: 'shoes',
          date: '2026-01-08',
          amount: 500,
          receivedBy: ME,
          accountId: 'sbi',
          shareReductions: [{ person: ME, amount: 500 }],
        },
      ],
    });
    expect(checkLedger(book, TODAY)).toEqual([]);
    expect(report(book, month('2025-12'))).toMatchObject({ spending: 1500, cashOut: 2000 });
    expect(report(book, month('2026-01'))).toMatchObject({ spending: 0, cashIn: 500, moneyIn: 0 });
  });

  it('5: lowering a settled share surfaces the overpayment and keeps the payment', () => {
    const book = ledger({
      bills: [
        bill(
          'dinner',
          '2025-12-20',
          'dinner',
          { [ME]: 400, rahul: 200, priya: 300 },
          { [ME]: 900 },
        ),
      ],
      settlements: [settle('s', '2026-01-05', 'rahul', 'received', 300, { dinner: 300 })],
    });
    expect(overpayments(book)).toEqual([
      { billId: 'dinner', person: 'rahul', amount: 100, paidBy: 'them' },
    ]);
    const resolved = resolveOverpayment(book, overpayments(book)[0]!, { kind: 'credit' });
    expect(overpayments(resolved)).toEqual([]);
    expect(resolved.settlements).toHaveLength(1);
    expect(resolved.settlements[0]).toMatchObject({ id: 's', date: '2026-01-05', amount: 300 });
  });

  it('6: companions who paid for themselves create no debt', () => {
    const book = ledger({
      bills: [
        {
          ...bill('lunch', '2026-01-03', 'dinner', { [ME]: 300 }, { [ME]: 300 }),
          companions: ['rahul', 'priya', 'cousin'],
        },
      ],
    });
    expect(checkLedger(book, TODAY)).toEqual([]);
    expect(balances(book).total).toEqual({ owedToMe: 0, iOwe: 0 });
    expect(report(book)).toMatchObject({ spending: 300, cashOut: 300 });
  });

  it('7: only paid installments count as spending', () => {
    const book = ledger({
      loans: [
        {
          id: 'laptop',
          name: 'Laptop',
          referenceValue: 60000,
          totalInstallments: 12,
          installmentsPaidBefore: 0,
        },
      ],
      bills: ['01', '02', '03'].map((m) => ({
        ...bill(`emi${m}`, `2026-${m}-05`, 'emi', { [ME]: 5000 }, { [ME]: 5000 }),
        loanId: 'laptop',
      })),
    });
    expect(checkLedger(book, TODAY)).toEqual([]);
    expect(report(book).spending).toBe(15000);
    expect(loanProgress(book, 'laptop')).toEqual({
      installmentsPaid: 3,
      totalInstallments: 12,
      spentSoFar: 15000,
    });
  });
});
