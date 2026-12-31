import { useState, type ReactNode, type SubmitEvent } from 'react';
import type { IconName } from '../components/Icon.tsx';
import { Sheet } from '../components/Sheet.tsx';
import { newId } from '../newId.ts';
import { IconPicker } from './IconPicker.tsx';
import { useChangeList, type ListName } from './useChangeList.ts';

interface ListItemSheetProps {
  list: ListName;
  /** Names a new one, such as "New account". */
  newTitle: string;
  /** Leave out to add a new one. */
  item?: { id: string; name: string; archived: boolean };
  /** Leave out when this list has no icons. */
  icon?: IconName;
  /** What else belongs to it, such as its category. */
  fields?: Record<string, string>;
  onClose: () => void;
  /** After a deletion, when the screen behind the sheet no longer exists. */
  onDeleted?: () => void;
  children?: ReactNode;
}

/** Names an item and chooses its icon. A saved one can also be archived or deleted. */
export function ListItemSheet({
  list,
  newTitle,
  item,
  icon,
  fields,
  onClose,
  onDeleted = onClose,
  children,
}: ListItemSheetProps) {
  const [id] = useState(() => item?.id ?? newId());
  const [name, setName] = useState(item?.name ?? '');
  const [chosenIcon, setChosenIcon] = useState(icon);
  const saving = useChangeList(onClose);
  const deleting = useChangeList(onDeleted);
  const isBusy = saving.isPending || deleting.isPending;
  const problem = saving.error ?? deleting.error;

  function handleSubmit(event: SubmitEvent) {
    event.preventDefault();
    const body = { id, name, ...fields, ...(chosenIcon && { icon: chosenIcon }) };
    deleting.reset();
    saving.mutate({ method: 'PUT', path: list, body });
  }

  function setArchived(archived: boolean) {
    deleting.reset();
    saving.mutate({ method: 'PUT', path: `${list}/${id}/archived`, body: { archived } });
  }

  function deleteItem() {
    saving.reset();
    deleting.mutate({ method: 'DELETE', path: `${list}/${id}` });
  }

  return (
    <Sheet title={item?.name ?? newTitle} onClose={onClose}>
      <form className="form" onSubmit={handleSubmit}>
        <label className="field">
          Name
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={60}
            autoComplete="off"
          />
        </label>
        {chosenIcon && <IconPicker selected={chosenIcon} onSelect={setChosenIcon} />}
        {problem && (
          <p className="problem" role="alert">
            {problem.message}
          </p>
        )}
        <button className="button" disabled={isBusy}>
          Save
        </button>
      </form>
      {children}
      {item && (
        <div className="entry-actions">
          <button
            className="button button-quiet"
            onClick={() => setArchived(!item.archived)}
            disabled={isBusy}
          >
            {item.archived ? 'Restore' : 'Archive'}
          </button>
          <button className="button button-quiet" onClick={deleteItem} disabled={isBusy}>
            Delete
          </button>
        </div>
      )}
    </Sheet>
  );
}
