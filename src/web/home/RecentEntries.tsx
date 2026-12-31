import { Link } from 'react-router';
import type { Entry, Lists } from '../../shared/api.ts';
import { describeEntry } from '../entries/describeEntry.ts';
import { EntryRow } from '../entries/EntryRow.tsx';

interface RecentEntriesProps {
  entries: Entry[];
  lists: Lists;
}

export function RecentEntries({ entries, lists }: RecentEntriesProps) {
  return (
    <section className="card">
      <h2>Recent entries</h2>
      {entries.length === 0 && <p className="muted">Nothing yet. Tap Add to start.</p>}
      <ul className="entry-list">
        {entries.map((entry) => (
          <EntryRow key={entry.id} entry={entry} lists={lists}>
            <Link
              className="button button-quiet"
              to={`/entries/${entry.type}/${entry.id}/repeat`}
              aria-label={`Repeat ${describeEntry(entry, lists).title}`}
            >
              Repeat
            </Link>
          </EntryRow>
        ))}
      </ul>
    </section>
  );
}
