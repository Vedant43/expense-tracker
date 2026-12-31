import { useEffect, useRef } from 'react';
import { Link } from 'react-router';

const CHOICES = [
  { path: '/new/expense', label: 'Expense' },
  { path: '/new/money_in', label: 'Money In' },
  { path: '/new/transfer', label: 'Transfer' },
];

/** Asks what to add. The browser keeps the focus inside and closes it on Escape. */
export function AddSheet({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => dialog.current?.showModal(), []);

  return (
    <dialog ref={dialog} className="sheet" aria-labelledby="add-title" onClose={onClose}>
      <h2 id="add-title">Add</h2>
      {CHOICES.map(({ path, label }) => (
        <Link key={path} className="sheet-choice" to={path} onClick={onClose}>
          {label}
        </Link>
      ))}
      <button className="button button-quiet" onClick={onClose}>
        Cancel
      </button>
    </dialog>
  );
}
