import type { History, Payment } from '../../shared/api.ts';
import type { Transaction } from '../database/connection.ts';
import { findEntries, type EntryFilter } from '../entries/queries.ts';
import { getPeople } from '../people/service.ts';
import { findSettlements } from '../settlements/queries.ts';

export interface HistoryFilter extends Omit<EntryFilter, 'type'> {
  /** One kind of entry, or "payment" for repayments only. */
  type?: EntryFilter['type'] | 'payment';
}

/** Entries and repayments, each newest first. */
export async function getHistory(
  tx: Transaction,
  { type, ...filter }: HistoryFilter,
): Promise<History> {
  if (type === 'payment') {
    return { entries: [], hasMore: false, payments: await findPayments(tx, filter) };
  }
  if (type) return { ...(await findEntries(tx, { ...filter, type })), payments: [] };

  const list = await findEntries(tx, filter);
  const payments = await findPayments(tx, filter);
  // When older entries are left out, older repayments are too.
  const oldestShown = list.hasMore ? (list.entries.at(-1)?.happenedAt ?? '') : '';
  return { ...list, payments: payments.filter(({ happenedAt }) => happenedAt >= oldestShown) };
}

async function findPayments(
  tx: Transaction,
  { month = '', text = '' }: Omit<EntryFilter, 'type'>,
): Promise<Payment[]> {
  const people = await getPeople(tx);
  const isMatch = ({ personId }: Payment) => {
    const name = people.find(({ id }) => id === personId)?.name ?? '';
    return name.toLowerCase().includes(text.toLowerCase());
  };
  const settlements = await findSettlements(tx);
  return settlements
    .filter((settlement) => settlement.type === 'payment')
    .filter((payment) => payment.happenedAt.startsWith(month) && isMatch(payment));
}
