import type { Entry, EntryList, Lists } from '../../shared/api.ts';
import { EntryRow } from '../entries/EntryRow.tsx';
import { formatDay } from '../format.ts';

interface EntriesByDayProps {
  list: EntryList;
  lists: Lists;
}

export function EntriesByDay({ list, lists }: EntriesByDayProps) {
  if (list.entries.length === 0) return <p className="muted">No entries found.</p>;

  return (
    <>
      {groupByDay(list.entries).map(([day, entries]) => (
        <section key={day} className="card">
          <h2>{formatDay(day)}</h2>
          <ul className="entry-list">
            {entries.map((entry) => (
              <EntryRow key={entry.id} entry={entry} lists={lists} />
            ))}
          </ul>
        </section>
      ))}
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
    const day = entry.happenedAt.slice(0, 10);
    days.set(day, [...(days.get(day) ?? []), entry]);
  }
  return [...days];
}
