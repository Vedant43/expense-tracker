import type { Entry, ExpenseEntry, History, Payment, Settlement } from '../../shared/api.ts';
import type { Transaction } from '../database/connection.ts';
import { findEntries, type EntryFilter } from '../entries/queries.ts';
import { getPeople } from '../people/service.ts';
import { getCosts, loadLedger } from './ledger.ts';

export interface HistoryFilter extends Omit<EntryFilter, 'type'> {
  /** One kind of entry, or "payment" for repayments only. */
  type?: EntryFilter['type'] | 'payment';
}

type TextAndMonth = Omit<EntryFilter, 'type'>;

/** Entries, repayments and refunds. Refunds belong with the expenses. */
export async function getHistory(
  tx: Transaction,
  { type, ...filter }: HistoryFilter,
): Promise<History> {
  const all = await loadLedger(tx);
  const list =
    type === 'payment'
      ? { entries: [], hasMore: false }
      : await findEntries(tx, type ? { ...filter, type } : filter);
  // When older entries are left out, older repayments and refunds are too.
  const oldestShown = list.hasMore ? (list.entries.at(-1)?.happenedAt ?? '') : '';
  const isShown = ({ happenedAt }: { happenedAt: string }) =>
    happenedAt >= oldestShown && happenedAt.startsWith(filter.month ?? '');

  // A repayment has no place or tag of its own.
  const showsPayments = (!type || type === 'payment') && !filter.place && !filter.tag;
  const showsRefunds = !type || type === 'expense';
  return {
    ...list,
    costs: getCosts(all.ledger, list.entries),
    payments: showsPayments
      ? (await findPayments(tx, all.settlements, filter)).filter(isShown)
      : [],
    refunds: showsRefunds
      ? findRefundsWithExpense(all.refunds, all.entries, filter).filter(isShown)
      : [],
  };
}

async function findPayments(
  tx: Transaction,
  settlements: Settlement[],
  { text = '' }: TextAndMonth,
): Promise<Payment[]> {
  const people = await getPeople(tx);
  const names = new Map(people.map(({ id, name }) => [id, name]));
  return settlements
    .filter((settlement) => settlement.type === 'payment')
    .filter(({ personId }) => contains(names.get(personId) ?? '', text));
}

function findRefundsWithExpense(
  refunds: Omit<History['refunds'][number], 'expense'>[],
  entries: Entry[],
  { text = '', place, tag }: TextAndMonth,
): History['refunds'] {
  const expenses = new Map(
    entries
      .filter((entry): entry is ExpenseEntry => entry.type === 'expense')
      .map((expense) => [expense.id, expense]),
  );
  return refunds.flatMap((refund) => {
    const expense = expenses.get(refund.billId);
    if (!expense || !contains(`${expense.description} ${expense.place}`, text)) return [];
    if (place && expense.place.toLowerCase() !== place.toLowerCase()) return [];
    if (tag && !expense.tags.includes(tag)) return [];
    return [{ ...refund, expense }];
  });
}

const contains = (value: string, text: string) => value.toLowerCase().includes(text.toLowerCase());
