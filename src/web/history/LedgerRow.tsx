import { Link } from 'react-router';
import type { Entry, Lists } from '../../shared/api.ts';
import { getMyShare } from '../../shared/split.ts';
import { describeEntry } from '../entries/describeEntry.ts';
import { formatDay, formatNumber, formatShortMonth, formatShortWeekday } from '../format.ts';

interface LedgerRowProps {
  entry: Entry;
  lists: Lists;
  dateCell: { date: string; rowCount: number } | undefined;
}

export function LedgerRow({ entry, lists, dateCell }: LedgerRowProps) {
  const { title, detail, amount } = describeEntry(entry, lists);
  const isTransfer = entry.type === 'transfer';

  return (
    <tr>
      {dateCell && <DateCell {...dateCell} />}
      <td>
        <Link className="ledger-link" to={`/entries/${entry.type}/${entry.id}`}>
          <span className="entry-title">{title}</span>
          <span className="entry-detail">
            {/* A transfer is neither money out nor money in. */}
            {isTransfer ? `${amount} moved · ${detail}` : detail}
          </span>
        </Link>
      </td>
      <td className="ledger-amount">
        {entry.type === 'expense' && formatNumber(getMyShare(entry))}
      </td>
      <td className="ledger-amount">{entry.type === 'money_in' && formatNumber(entry.amount)}</td>
    </tr>
  );
}

function DateCell({ date, rowCount }: { date: string; rowCount: number }) {
  const weekday = formatShortWeekday(date);
  return (
    <th
      className="ledger-date"
      scope="rowgroup"
      rowSpan={rowCount}
      data-sunday={weekday === 'Sun'}
      aria-label={formatDay(date)}
    >
      <strong>{Number(date.slice(8))}</strong>
      <span>{weekday}</span>
      <span>{formatShortMonth(date.slice(0, 7))}</span>
    </th>
  );
}
