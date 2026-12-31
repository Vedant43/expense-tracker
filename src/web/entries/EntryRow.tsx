import { Link } from 'react-router';
import type { Entry, Lists } from '../../shared/api.ts';
import { Icon } from '../components/Icon.tsx';
import { describeEntry } from './describeEntry.ts';
import { entryIcon } from './entryIcon.ts';

interface EntryRowProps {
  entry: Entry;
  lists: Lists;
  /** What an expense really cost me. */
  cost: number | undefined;
}

/** One line of a page: tap it to edit, or tap Again to repeat it. */
export function EntryRow({ entry, lists, cost }: EntryRowProps) {
  const { title, detail, amount } = describeEntry(entry, lists, cost);
  const address = `/entries/${entry.type}/${entry.id}`;
  return (
    <li className="entry-row">
      <Icon name={entryIcon(entry, lists)} />
      <Link className="entry-link" to={address}>
        <span className="entry-title">{title}</span>
        <span className="entry-amount">{amount}</span>
        <span className="entry-detail">{detail}</span>
      </Link>
      <Link className="text-button" to={`${address}/repeat`} aria-label={`Repeat ${title}`}>
        Again
      </Link>
    </li>
  );
}
