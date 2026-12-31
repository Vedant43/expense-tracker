import type { ReactNode } from 'react';
import { Link } from 'react-router';
import type { Entry, Lists } from '../../shared/api.ts';
import { describeEntry } from './describeEntry.ts';

interface EntryRowProps {
  entry: Entry;
  lists: Lists;
  /** An action shown after the amount. */
  children?: ReactNode;
}

export function EntryRow({ entry, lists, children }: EntryRowProps) {
  const { title, detail, amount } = describeEntry(entry, lists);
  return (
    <li className="entry-row">
      <Link className="entry-link" to={`/entries/${entry.type}/${entry.id}`}>
        <span className="entry-title">{title}</span>
        <span className="entry-amount">{amount}</span>
        <span className="entry-detail">{detail}</span>
      </Link>
      {children}
    </li>
  );
}
