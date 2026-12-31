import type { History, Lists } from '../../shared/api.ts';
import type { HistoryItem } from './describeItem.ts';
import { LedgerRow } from './LedgerRow.tsx';

interface AccountBookProps {
  history: History;
  lists: Lists;
}

/** Everything by day, with money out and money in in their own columns. */
export function AccountBook({ history, lists }: AccountBookProps) {
  const items = [...history.entries, ...history.payments].sort((first, second) =>
    second.happenedAt.localeCompare(first.happenedAt),
  );
  if (items.length === 0) return <p className="muted">No entries found.</p>;

  return (
    <>
      <table className="book">
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">Details</th>
            <th scope="col">Out</th>
            <th scope="col">In</th>
          </tr>
        </thead>
        {groupByDay(items).map(([date, dayItems]) => (
          <tbody key={date}>
            {dayItems.map((item, index) => (
              <LedgerRow
                key={item.id}
                item={item}
                lists={lists}
                // The date is written once, beside the first line of its day.
                dateCell={index === 0 ? { date, rowCount: dayItems.length } : undefined}
              />
            ))}
          </tbody>
        ))}
      </table>
      {history.hasMore && (
        <p className="muted">Older entries are not shown. Search or filter to find them.</p>
      )}
    </>
  );
}

/** Keeps the order of the items, which is newest first. */
function groupByDay(items: HistoryItem[]): [string, HistoryItem[]][] {
  const days = new Map<string, HistoryItem[]>();
  for (const item of items) {
    const date = item.happenedAt.slice(0, 10);
    days.set(date, [...(days.get(date) ?? []), item]);
  }
  return [...days];
}
