import { Link } from 'react-router';
import type { Lists, OpenItem } from '../../shared/api.ts';
import { formatShortDay } from '../format.ts';
import { getItemTitle } from './itemTitle.ts';
import { OwedCell } from './OwedCell.tsx';

/** What is still owed in each direction. */
export function OpenItems({ items, lists }: { items: OpenItem[]; lists: Lists }) {
  return (
    <table className="owed-table">
      <thead>
        <tr>
          <th scope="col">Still open</th>
          <th scope="col">Owes me</th>
          <th scope="col">I owe</th>
        </tr>
      </thead>
      <tbody>
        {items.map((item) => (
          <tr key={item.id}>
            <th scope="row">
              <ItemName item={item} lists={lists} />
            </th>
            <OwedCell amount={item.outstanding} />
            <OwedCell amount={-item.outstanding} />
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** A bill opens its expense. Credit has no page of its own. */
function ItemName({ item, lists }: { item: OpenItem; lists: Lists }) {
  const name = (
    <>
      {getItemTitle(item, lists)}
      <span className="entry-detail">{formatShortDay(item.happenedAt.slice(0, 10))}</span>
    </>
  );
  if (item.kind === 'credit') return <span className="person-link">{name}</span>;
  return (
    <Link className="person-link" to={`/entries/expense/${item.id}`}>
      {name}
    </Link>
  );
}
