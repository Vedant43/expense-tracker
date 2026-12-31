import type { Lists, OpenItem } from '../../shared/api.ts';
import { RupeeCell } from '../components/RupeeCell.tsx';
import { formatNumber, formatShortDay } from '../format.ts';
import { getItemTitle } from './itemTitle.ts';

interface AllocationTableProps {
  items: OpenItem[];
  /** How much of the payment goes to each item. */
  allocated: Map<string, number>;
  onChange: (allocated: Map<string, number>) => void;
  lists: Lists;
}

/** What a payment is for, and what will be left afterwards. */
export function AllocationTable({ items, allocated, onChange, lists }: AllocationTableProps) {
  return (
    <table className="split-table">
      <thead>
        <tr>
          <th scope="col">Pays for</th>
          <th scope="col">This</th>
          <th scope="col">Left</th>
        </tr>
      </thead>
      <tbody>
        {items.map((item) => {
          const title = getItemTitle(item, lists);
          const part = allocated.get(item.id) ?? 0;
          return (
            <tr key={item.id}>
              <th scope="row">
                {title}
                <span className="entry-detail">{formatShortDay(item.happenedAt.slice(0, 10))}</span>
              </th>
              <td>
                <RupeeCell
                  label={`For ${title}`}
                  value={part}
                  onChange={(value) => onChange(new Map(allocated).set(item.id, value))}
                />
              </td>
              <td className="left-over">{formatNumber(Math.abs(item.outstanding) - part)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
