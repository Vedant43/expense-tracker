import type { ReactNode } from 'react';
import { Icon, type IconName } from '../components/Icon.tsx';
import { useChangeList, type ListName } from './useChangeList.ts';

export interface ListRow {
  id: string;
  name: string;
  archived: boolean;
  icon?: IconName;
  /** Such as "Default". */
  detail?: string;
}

interface ListTableProps {
  list: ListName;
  rows: ListRow[];
  /** The name as a link or a button, around the given content. */
  renderName: (row: ListRow, content: ReactNode) => ReactNode;
}

/** A list that can be put in another order. Archived rows wait at the end. */
export function ListTable({ list, rows, renderName }: ListTableProps) {
  const reordering = useChangeList();
  const active = rows.filter(({ archived }) => !archived);
  const archived = rows.filter((row) => row.archived);

  function move(index: number, step: 1 | -1) {
    const ids = active.map(({ id }) => id);
    [ids[index], ids[index + step]] = [ids[index + step]!, ids[index]!];
    const body = { ids: [...ids, ...archived.map(({ id }) => id)] };
    reordering.mutate({ method: 'PUT', path: `${list}/order`, body });
  }

  const renderRow = (row: ListRow) =>
    renderName(
      row,
      <>
        {row.icon && <Icon name={row.icon} />}
        <span>
          {row.name} {row.detail && <span className="entry-detail">{row.detail}</span>}
        </span>
      </>,
    );

  return (
    <>
      {reordering.isError && (
        <p className="problem" role="alert">
          {reordering.error.message}
        </p>
      )}
      <ul className="settings-list">
        {active.map((row, index) => (
          <li key={row.id}>
            {renderRow(row)}
            <button
              className="icon-button"
              aria-label={`Move ${row.name} up`}
              onClick={() => move(index, -1)}
              disabled={index === 0 || reordering.isPending}
            >
              <Icon name="up" />
            </button>
            <button
              className="icon-button"
              aria-label={`Move ${row.name} down`}
              onClick={() => move(index, 1)}
              disabled={index === active.length - 1 || reordering.isPending}
            >
              <Icon name="down" />
            </button>
          </li>
        ))}
      </ul>
      {archived.length > 0 && (
        <details className="more">
          <summary>Archived</summary>
          <ul className="settings-list">
            {archived.map((row) => (
              <li key={row.id}>{renderRow(row)}</li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}
