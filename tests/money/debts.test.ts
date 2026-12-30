import { describe, expect, it } from 'vitest';
import { balances, billDebts, ME, report, type Offset } from '../../src/money/index.ts';
import { bill, ledger } from './helpers.ts';

describe('billDebts', () => {
  it('handles several payers', () => {
    const dinner = bill(
      'dinner',
      '2026-01-01',
      'dinner',
      { [ME]: 300, rahul: 300, priya: 300 },
      { [ME]: 500, rahul: 400 },
    );
    expect(billDebts(dinner, [])).toEqual([
      { from: 'priya', to: ME, amount: 200 },
      { from: 'priya', to: 'rahul', amount: 100 },
    ]);
  });
});

describe('balances', () => {
  it("keeps friends' debts to each other out of my balances", () => {
    const shares = { [ME]: 300, rahul: 300, priya: 300 };
    const book = ledger({
      bills: [bill('dinner', '2026-01-01', 'dinner', shares, { rahul: 900 })],
    });
    expect(balances(book).total).toEqual({ owedToMe: 0, iOwe: 300 });
    expect(balances(book).byPerson.has('priya')).toBe(false);
  });

  it('does not cancel opposite debts until I offset them', () => {
    const book = ledger({
      bills: [
        bill('dinner', '2026-01-01', 'dinner', { [ME]: 300, rahul: 300 }, { [ME]: 600 }),
        bill('movie', '2026-01-02', 'movies', { [ME]: 250 }, { rahul: 250 }),
      ],
    });
    expect(balances(book).total).toEqual({ owedToMe: 300, iOwe: 250 });

    const offset: Offset = {
      id: 'offset',
      date: '2026-01-03',
      person: 'rahul',
      theyOweMe: [{ billId: 'dinner', amount: 250 }],
      iOweThem: [{ billId: 'movie', amount: 250 }],
    };
    const afterOffset = { ...book, offsets: [offset] };
    expect(balances(afterOffset).total).toEqual({ owedToMe: 50, iOwe: 0 });
    expect(report(afterOffset)).toMatchObject({ spending: 550, cashOut: 600, cashIn: 0 });
  });
});
