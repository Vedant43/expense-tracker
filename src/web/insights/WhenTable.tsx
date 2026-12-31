import { Link } from 'react-router';
import type { Group } from './groups.ts';
import { sum } from '../../money/index.ts';
import { formatCalendarAmount, formatRupees } from '../format.ts';
import { getEntriesAddress } from './entriesAddress.ts';
import { getMomentId, TIMES_OF_DAY, WEEKDAYS } from './groups.ts';
import type { Period } from './periods.ts';

interface WhenTableProps {
  period: Period;
  /** Spending grouped by "when". */
  groups: Group[];
}

/** Spending by weekday and time of day. */
export function WhenTable({ period, groups }: WhenTableProps) {
  const spent = groups.filter(({ amount }) => amount > 0);
  if (spent.length === 0) return null;
  const usual = sum(spent.map(({ amount }) => amount)) / spent.length;

  function renderCell(weekday: number, time: string) {
    const id = getMomentId(weekday, time);
    const group = spent.find((candidate) => candidate.id === id);
    return (
      <td key={id} data-high={group !== undefined && group.amount > usual}>
        {group && (
          <Link
            to={getEntriesAddress(period, { grouping: 'when', id })}
            aria-label={`${id}: ${formatRupees(group.amount)}`}
          >
            {formatCalendarAmount(group.amount)}
          </Link>
        )}
      </td>
    );
  }

  return (
    <section>
      <h2>When you spend</h2>
      <p className="muted">Bold means more than usual.</p>
      <table className="when-table">
        <thead>
          <tr>
            <td />
            {WEEKDAYS.map((weekday) => (
              <th key={weekday} scope="col" data-sunday={weekday === 'Sun'}>
                {weekday}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {TIMES_OF_DAY.map(({ name }) => (
            <tr key={name}>
              <th scope="row">{name}</th>
              {WEEKDAYS.map((_, weekday) => renderCell(weekday, name))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
