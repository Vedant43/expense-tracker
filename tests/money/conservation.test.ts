import * as fc from 'fast-check';
import { expect, it } from 'vitest';
import {
  apportion,
  balances,
  billDebts,
  checkLedger,
  ME,
  overpayments,
  report,
  resolveOverpayment,
  sum,
  type Bill,
  type Ledger,
} from '../../src/money/index.ts';
import { ledger, settle, TODAY } from './helpers.ts';

/** These run the rules on thousands of random cases instead of hand-picked ones. */

const PEOPLE = [ME, 'rahul', 'priya', 'cousin'];
const weights = fc
  .array(fc.integer({ min: 0, max: 5000 }), { minLength: 4, maxLength: 4 })
  .filter((w) => sum(w) > 0);

const anyBill = (id: string): fc.Arbitrary<Bill> =>
  fc
    .record({
      total: fc.integer({ min: 2, max: 50_000 }),
      shares: weights,
      paid: weights,
      cut: fc.integer({ min: 1, max: 49_999 }),
    })
    .map(({ total, shares, paid, cut }) => {
      const first = Math.min(cut, total - 1);
      return {
        id,
        date: '2026-01-01',
        total,
        lines: [
          { id: `${id}a`, subcategoryId: 'a', amount: first },
          { id: `${id}b`, subcategoryId: 'b', amount: total - first },
        ],
        shares: apportion(total, shares).map((amount, i) => ({ person: PEOPLE[i]!, amount })),
        payments: apportion(total, paid)
          .map((amount, i) => ({
            person: PEOPLE[i]!,
            amount,
            ...(i === 0 && { accountId: 'sbi' }),
          }))
          .filter((p) => p.amount > 0),
      };
    });

it('debts on a bill exactly cover what each person over- or underpaid', async () => {
  await fc.assert(
    fc.property(anyBill('b'), (b) => {
      const debts = billDebts(b, []);
      const of = (rows: { person: string; amount: number }[], person: string) =>
        sum(rows.filter((r) => r.person === person).map((r) => r.amount));
      for (const person of PEOPLE) {
        const owed = sum(debts.filter((d) => d.to === person).map((d) => d.amount));
        const owes = sum(debts.filter((d) => d.from === person).map((d) => d.amount));
        expect(owed - owes).toBe(of(b.payments, person) - of(b.shares, person));
      }
    }),
  );
});

/** Every rupee that left my accounts was spent, invested, or is owed to me. */
function expectNothingLost(book: Ledger) {
  const { spending, moneyIn, netCashFlow, netContributions } = report(book);
  const { owedToMe, iOwe } = balances(book).total;
  expect(netCashFlow).toBe(moneyIn - spending - netContributions - owedToMe + iOwe);
}

it('no rupee appears or disappears, whatever is recorded', async () => {
  const scenario = fc.record({
    x: anyBill('x'),
    y: anyBill('y'),
    refund: fc.double({ min: 0, max: 1, noNaN: true }),
    refundTo: fc.constantFrom(...PEOPLE),
    repaid: fc.integer({ min: 1, max: 60_000 }),
    income: fc.integer({ min: 1, max: 100_000 }),
    invested: fc.integer({ min: 1, max: 100_000 }),
    keepAsCredit: fc.boolean(),
  });
  await fc.assert(
    fc.property(scenario, (s) => {
      const amount = Math.floor(s.x.total * s.refund);
      const reductions = apportion(
        amount,
        s.x.shares.map((p) => p.amount),
      );
      let book = ledger({
        bills: [s.x, s.y],
        refunds:
          amount === 0
            ? []
            : [
                {
                  id: 'r',
                  billId: 'x',
                  date: '2026-01-02',
                  amount,
                  receivedBy: s.refundTo,
                  ...(s.refundTo === ME && { accountId: 'sbi' }),
                  shareReductions: s.x.shares.map((p, i) => ({
                    person: p.person,
                    amount: reductions[i]!,
                  })),
                },
              ],
        settlements: [
          settle('s1', '2026-01-03', 'rahul', 'received', s.repaid, { x: s.repaid }),
          settle('s2', '2026-01-03', 'priya', 'paid', s.repaid, { y: s.repaid }),
        ],
        moneyIn: [
          {
            id: 'm',
            date: '2026-01-01',
            subcategoryId: 'salary',
            amount: s.income,
            accountId: 'sbi',
          },
        ],
        savings: [
          {
            id: 'v',
            date: '2026-01-01',
            direction: 'add',
            how: 'external',
            subcategoryId: 'funds',
            amount: s.invested,
            accountId: 'sbi',
          },
        ],
      });
      expectNothingLost(book);

      // Forgive whatever cousin still owes on the second bill.
      const cousinOwes = billDebts(s.y, []).find((d) => d.from === 'cousin' && d.to === ME);
      if (cousinOwes) {
        book.forgiven = [
          { id: 'f', date: '2026-01-04', billId: 'y', person: 'cousin', amount: cousinOwes.amount },
        ];
        expectNothingLost(book);
      }

      for (const over of overpayments(book)) {
        book = resolveOverpayment(
          book,
          over,
          s.keepAsCredit
            ? { kind: 'credit' }
            : {
                kind: 'returned',
                date: '2026-01-04',
                accountId: 'sbi',
                ids: [`back-${over.person}`],
              },
        );
        expectNothingLost(book);
      }
      expect(overpayments(book)).toEqual([]);
      expect(checkLedger(book, TODAY)).toEqual([]);
    }),
    { numRuns: 1000 },
  );
});
