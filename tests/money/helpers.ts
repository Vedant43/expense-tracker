import {
  emptyLedger,
  ME,
  sum,
  type Bill,
  type Ledger,
  type PersonAmount,
  type Settlement,
} from '../../src/money/index.ts';

export const TODAY = '2026-12-31';

/** Turns { rahul: 300 } into [{ person: 'rahul', amount: 300 }]. */
export const rows = (amounts: Record<string, number>): PersonAmount[] =>
  Object.entries(amounts).map(([person, amount]) => ({ person, amount }));

export const ledger = (facts: Partial<Ledger>): Ledger => ({ ...emptyLedger(), ...facts });

export function bill(
  id: string,
  date: string,
  subcategoryId: string,
  shares: Record<string, number>,
  paid: Record<string, number>,
): Bill {
  const total = sum(Object.values(shares));
  return {
    id,
    date,
    total,
    lines: [{ id: `${id}-line`, subcategoryId, amount: total }],
    shares: rows(shares),
    payments: rows(paid).map((payment) =>
      payment.person === ME ? { ...payment, accountId: 'sbi' } : payment,
    ),
  };
}

/** I pay ₹600 for food and ₹300 for a film, shared equally by three. */
export function outing(myAmounts?: { food: number; film: number }): Bill {
  const shares = { [ME]: 300, rahul: 300, priya: 300 };
  return {
    ...bill('outing', '2026-01-01', 'dinner', shares, { [ME]: 900 }),
    lines: [
      {
        id: 'food',
        subcategoryId: 'dinner',
        amount: 600,
        ...(myAmounts && { myAmount: myAmounts.food }),
      },
      {
        id: 'film',
        subcategoryId: 'movies',
        amount: 300,
        ...(myAmounts && { myAmount: myAmounts.film }),
      },
    ],
  };
}

export function settle(
  id: string,
  date: string,
  person: string,
  direction: Settlement['direction'],
  amount: number,
  amountsByBill: Record<string, number>,
): Settlement {
  return {
    id,
    date,
    person,
    direction,
    amount,
    accountId: 'sbi',
    allocations: Object.entries(amountsByBill).map(([billId, allocated]) => ({
      target: { kind: 'bill', billId },
      amount: allocated,
    })),
  };
}
