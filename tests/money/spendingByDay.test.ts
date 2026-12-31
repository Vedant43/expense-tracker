import { expect, it } from 'vitest';
import { emptyLedger, ME, month, spendingByDay, type Bill } from '../../src/money/index.ts';

const dinner = (id: string, date: string, myShare: number, friendShare = 0): Bill => ({
  id,
  date,
  total: myShare + friendShare,
  lines: [{ id: `${id}-line`, subcategoryId: 'dinner', amount: myShare + friendShare }],
  shares: [
    { person: ME, amount: myShare },
    ...(friendShare ? [{ person: 'rahul', amount: friendShare }] : []),
  ],
  payments: [{ person: ME, amount: myShare + friendShare, accountId: 'sbi' }],
});

it('adds up only my own share, on the day of each bill', () => {
  const ledger = emptyLedger();
  ledger.bills.push(
    dinner('a', '2026-01-15', 300, 600),
    dinner('b', '2026-01-15', 30),
    dinner('c', '2026-01-16', 50),
    dinner('d', '2026-02-01', 70),
  );
  expect([...spendingByDay(ledger, month('2026-01'))]).toEqual([
    ['2026-01-15', 330],
    ['2026-01-16', 50],
  ]);
});
