import type { Entry } from '../../shared/api.ts';
import { Sheet } from '../components/Sheet.tsx';
import { formatDay } from '../format.ts';
import { useLists } from '../lists/useLists.ts';
import { describeEntry } from './describeEntry.ts';

export interface SimilarEntrySheetProps {
  /** The one that is already saved. */
  entry: Entry;
  onSaveAnyway: () => void;
  onClose: () => void;
}

/** Points out that nearly the same entry exists. Saving is always still possible. */
export function SimilarEntrySheet({ entry, onSaveAnyway, onClose }: SimilarEntrySheetProps) {
  const lists = useLists();
  const { title, amount } = lists.data
    ? describeEntry(entry, lists.data)
    : { title: entry.description, amount: '' };
  const day = formatDay(entry.happenedAt.slice(0, 10));
  const time = entry.happenedAt.slice(11, 16);

  return (
    <Sheet title="Already added?" onClose={onClose}>
      <p>
        You have nearly the same entry: {[title, amount].filter(Boolean).join(' · ')}, {day} at{' '}
        {time}.
      </p>
      <button type="button" className="button" onClick={onSaveAnyway}>
        Save this one too
      </button>
    </Sheet>
  );
}
