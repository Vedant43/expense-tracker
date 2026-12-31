import type { Entry, EntryList, Lists } from '../../shared/api.ts';
import { LedgerRow } from './LedgerRow.tsx';

interface AccountBookProps {
  list: EntryList;
  lists: Lists;
}

/** Entries by day, with money out and money in in their own columns. */
export function AccountBook({ list, lists }: AccountBookProps) {
  if (list.entries.length === 0) return <p className="muted">No entries found.</p>;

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
        {groupByDay(list.entries).map(([date, entries]) => (
          <tbody key={date}>
            {entries.map((entry, index) => (
              <LedgerRow
                key={entry.id}
                entry={entry}
                lists={lists}
                // The date is written once, beside the first entry of its day.
                dateCell={index === 0 ? { date, rowCount: entries.length } : undefined}
              />
            ))}
          </tbody>
        ))}
      </table>
      {list.hasMore && (
        <p className="muted">Older entries are not shown. Search or filter to find them.</p>
      )}
    </>
  );
}

/** Keeps the order of the entries, which is newest first. */
function groupByDay(entries: Entry[]): [string, Entry[]][] {
  const days = new Map<string, Entry[]>();
  for (const entry of entries) {
    const date = entry.happenedAt.slice(0, 10);
    days.set(date, [...(days.get(date) ?? []), entry]);
  }
  return [...days];
}
