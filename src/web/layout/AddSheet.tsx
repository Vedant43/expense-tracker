import { Link } from 'react-router';
import { Sheet } from '../components/Sheet.tsx';

const CHOICES = [
  { path: '/new/expense', label: 'Expense' },
  { path: '/new/money_in', label: 'Money In' },
  { path: '/new/savings', label: 'Savings & Investments' },
  { path: '/new/transfer', label: 'Transfer' },
];

/** Asks what to add. */
export function AddSheet({ onClose }: { onClose: () => void }) {
  return (
    <Sheet title="Add" onClose={onClose}>
      {CHOICES.map(({ path, label }) => (
        <Link key={path} className="sheet-choice" to={path} onClick={onClose}>
          {label}
        </Link>
      ))}
    </Sheet>
  );
}
