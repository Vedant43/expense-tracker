import { Link } from 'react-router';
import type { Lists } from '../../shared/api.ts';
import { formatRupees } from '../format.ts';
import { describeEntry } from './describeEntry.ts';

/** Expenses entered often. Each opens a filled-in copy, ready to save. */
export function UsualExpenses({ lists }: { lists: Lists }) {
  if (lists.usuals.length === 0) return null;
  return (
    <section className="usuals">
      <h2>Your usuals</h2>
      {lists.usuals.map((entry) => (
        <Link key={entry.id} to={`/entries/expense/${entry.id}/repeat`}>
          {describeEntry(entry, lists).title} {formatRupees(entry.amount)}
        </Link>
      ))}
    </section>
  );
}
