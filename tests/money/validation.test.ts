import { describe, expect, it } from 'vitest';
import { checkLedger, ME, type Bill, type Ledger, type Refund } from '../../src/money/index.ts';
import { bill, ledger, outing, rows, settle, TODAY } from './helpers.ts';

const problemCodes = (book: Ledger, today = TODAY) =>
  checkLedger(book, today).map((problem) => problem.code);

const coffee = (changes: Partial<Bill> = {}) =>
  ledger({
    bills: [{ ...bill('coffee', '2026-01-01', 'coffee', { [ME]: 30 }, { [ME]: 30 }), ...changes }],
  });

const refund = (changes: Partial<Refund>): Refund => ({
  id: 'refund',
  billId: 'coffee',
  date: '2026-01-02',
  amount: 20,
  receivedBy: ME,
  accountId: 'sbi',
  shareReductions: rows({ [ME]: 20 }),
  ...changes,
});

describe('bills', () => {
  it('accepts today and past dates', () => {
    expect(problemCodes(coffee(), '2026-01-01')).toEqual([]);
    expect(problemCodes(coffee(), '2026-06-01')).toEqual([]);
  });

  it.each<[string, Ledger, string]>([
    ['paise', coffee({ total: 17.5 }), 'NOT_WHOLE_RUPEES'],
    ['a future date', coffee({ date: '2027-01-01' }), 'FUTURE_DATE'],
    ['an impossible date', coffee({ date: '2026-02-30' }), 'BAD_DATE'],
    ['no account', coffee({ payments: rows({ [ME]: 30 }) }), 'ACCOUNT_REQUIRED'],
    ['shares that do not add up', coffee({ shares: rows({ [ME]: 20 }) }), 'DOES_NOT_ADD_UP'],
    ['no category', coffee({ lines: [] }), 'CATEGORY_REQUIRED'],
    ['an unknown loan', coffee({ loanId: 'missing' }), 'UNKNOWN_LOAN'],
  ])('rejects %s', (_name, book, expectedCode) => {
    expect(problemCodes(book)).toContain(expectedCode);
  });

  it('checks that my category amounts add up to my share', () => {
    expect(problemCodes(ledger({ bills: [outing({ food: 300, film: 0 })] }))).toEqual([]);
    expect(problemCodes(ledger({ bills: [outing({ food: 300, film: 50 })] }))).toEqual([
      'DOES_NOT_ADD_UP',
    ]);
  });
});

describe('refunds', () => {
  it('cannot total more than was paid', () => {
    const refunds = [refund({ id: 'first' }), refund({ id: 'second' })];
    expect(problemCodes({ ...coffee(), refunds })).toContain('REFUND_TOO_LARGE');
  });

  it('cannot take more off a category than my part of it', () => {
    const book = ledger({
      bills: [outing({ food: 300, film: 0 })],
      refunds: [refund({ billId: 'outing', lineId: 'film' })],
    });
    expect(problemCodes(book)).toEqual(['REFUND_EXCEEDS_LINE_SHARE']);
  });
});

describe('settlements', () => {
  it('cannot allocate more than was paid', () => {
    const book = ledger({
      ...coffee(),
      settlements: [settle('payment', '2026-01-02', 'rahul', 'received', 10, { coffee: 20 })],
    });
    expect(problemCodes(book)).toEqual(['OVER_ALLOCATED']);
  });

  it('cannot forgive someone who owes nothing', () => {
    const book = ledger({
      ...coffee(),
      forgiven: [
        { id: 'forgiven', date: '2026-01-02', billId: 'coffee', person: 'rahul', amount: 10 },
      ],
    });
    expect(problemCodes(book)).toEqual(['NOTHING_TO_FORGIVE']);
  });
});

it('rejects a transfer to the same account', () => {
  const book = ledger({
    transfers: [
      {
        id: 'transfer',
        date: '2026-01-01',
        amount: 500,
        fromAccountId: 'sbi',
        toAccountId: 'sbi',
      },
    ],
  });
  expect(problemCodes(book)).toEqual(['SAME_ACCOUNT']);
});
