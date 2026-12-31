import { Link } from 'react-router';
import type { Costs, Lists } from '../../shared/api.ts';
import { formatDay, formatNumber, formatShortMonth, formatShortWeekday } from '../format.ts';
import { describeItem, type HistoryItem } from './describeItem.ts';

interface LedgerRowProps {
  item: HistoryItem;
  lists: Lists;
  costs: Costs;
  dateCell: { date: string; rowCount: number } | undefined;
}

export function LedgerRow({ item, lists, costs, dateCell }: LedgerRowProps) {
  const { title, detail, address, ...amounts } = describeItem(item, lists, costs);
  return (
    <tr>
      {dateCell && <DateCell {...dateCell} />}
      <td>
        <Link className="ledger-link" to={address}>
          <span className="entry-title">{title}</span>
          <span className="entry-detail">{detail}</span>
        </Link>
      </td>
      <td className="ledger-amount">{amounts.out !== undefined && formatNumber(amounts.out)}</td>
      <td className="ledger-amount">{amounts.in !== undefined && formatNumber(amounts.in)}</td>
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
