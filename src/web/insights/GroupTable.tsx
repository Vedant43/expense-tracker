import { Link } from 'react-router';
import { formatNumber } from '../format.ts';
import { formatTimes } from './formatPeriod.ts';
import type { Group } from './groups.ts';

interface GroupTableProps {
  label: string;
  groups: Group[];
  /** Given when the entries behind a row can be opened. */
  getAddress?: (group: Group) => string;
}

/** Each group with its amount, and a line as long as its part of the largest one. */
export function GroupTable({ label, groups, getAddress }: GroupTableProps) {
  if (groups.length === 0) return <p className="muted">Nothing in these dates.</p>;
  const highest = Math.max(1, ...groups.map(({ amount }) => amount));

  return (
    <table className="owed-table" aria-label={label}>
      <tbody>
        {groups.map((group) => {
          const content = (
            <>
              {group.name}
              <span className="entry-detail">{formatTimes(group.count)}</span>
              <span
                className="group-bar"
                style={{ width: `${(Math.max(0, group.amount) / highest) * 100}%` }}
              />
            </>
          );
          return (
            <tr key={group.id}>
              <th scope="row">
                {getAddress ? (
                  <Link className="person-link" to={getAddress(group)}>
                    {content}
                  </Link>
                ) : (
                  <span className="person-link">{content}</span>
                )}
              </th>
              <td>{formatNumber(group.amount)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
