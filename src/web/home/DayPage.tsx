import type { Entry, Lists } from '../../shared/api.ts';
import { EntryRow } from '../entries/EntryRow.tsx';
import { formatDay, formatRupees } from '../format.ts';

interface DayPageProps {
  date: string;
  spending: number;
  entries: Entry[];
  lists: Lists;
}

/** Everything entered on one day, closed with its total like a page of accounts. */
export function DayPage({ date, spending, entries, lists }: DayPageProps) {
  return (
    <section className="day-page" aria-labelledby="day-title">
      <h2 id="day-title">{formatDay(date)}</h2>
      {entries.length === 0 ? (
        <p className="muted">Nothing entered.</p>
      ) : (
        <>
          <ul className="entry-list">
            {entries.map((entry) => (
              <EntryRow key={entry.id} entry={entry} lists={lists} />
            ))}
          </ul>
          <p className="day-total">
            Spent this day <strong className="closed-total">{formatRupees(spending)}</strong>
          </p>
        </>
      )}
    </section>
  );
}
