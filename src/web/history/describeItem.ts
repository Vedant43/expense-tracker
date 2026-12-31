import type { Costs, Entry, History, Lists, Payment } from '../../shared/api.ts';
import { getMyShare } from '../../shared/split.ts';
import { describeEntry } from '../entries/describeEntry.ts';
import { formatRupees } from '../format.ts';
import { getPersonName } from '../people/personName.ts';

/** Anything that gets a line in the account book. */
export type HistoryItem = Entry | Payment | RefundItem;
type RefundItem = History['refunds'][number] & { type: 'refund' };

/** Newest first. */
export function listItems({ entries, payments, refunds }: History): HistoryItem[] {
  const refundItems = refunds.map((refund): RefundItem => ({ ...refund, type: 'refund' }));
  return [...entries, ...payments, ...refundItems].sort((first, second) =>
    second.happenedAt.localeCompare(first.happenedAt),
  );
}

interface ItemDescription {
  title: string;
  detail: string;
  address: string;
  /** Only spending goes in the Out column, and only Money In goes in the In column. */
  out?: number;
  in?: number;
}

export function describeItem(item: HistoryItem, lists: Lists, costs: Costs): ItemDescription {
  if (item.type === 'payment') return describePayment(item, lists);
  if (item.type === 'refund') return describeRefund(item, lists);

  const cost = costs[item.id];
  const { title, detail, amount } = describeEntry(item, lists, cost);
  const base = { title, detail, address: `/entries/${item.type}/${item.id}` };
  switch (item.type) {
    case 'expense':
      return { ...base, out: cost ?? getMyShare(item) };
    case 'money_in':
      return { ...base, in: item.amount };
    case 'savings':
      return { ...base, detail: `${amount} · ${detail}` };
    case 'transfer':
      return { ...base, detail: `${amount} moved · ${detail}` };
    case 'treat':
      return base;
  }
}

function describePayment(payment: Payment, { people, accounts }: Lists): ItemDescription {
  const name = getPersonName(people, payment.personId);
  const account = accounts.find(({ id }) => id === payment.accountId)?.name ?? 'Unknown';
  const isReceived = payment.direction === 'received';
  return {
    title: isReceived ? `${name} paid me` : `I paid ${name}`,
    detail: `${formatRupees(payment.amount)} repaid · ${isReceived ? 'into' : 'from'} ${account}`,
    address: `/people/${payment.personId}`,
  };
}

function describeRefund(refund: RefundItem, lists: Lists): ItemDescription {
  const { expense, amount, receivedBy, accountId } = refund;
  const receiver = accountId
    ? `into ${lists.accounts.find(({ id }) => id === accountId)?.name ?? 'Unknown'}`
    : `to ${getPersonName(lists.people, receivedBy)}`;
  return {
    title: `Refund: ${describeEntry(expense, lists).title}`,
    detail: `${formatRupees(amount)} back · ${receiver}`,
    address: `/entries/expense/${expense.id}`,
  };
}
