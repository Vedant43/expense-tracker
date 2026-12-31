import { addMonths } from '../../shared/months.ts';
import { formatMonth } from '../format.ts';
import { currentMonth } from '../localTime.ts';

interface MonthSwitcherProps {
  month: string;
  onChange: (month: string) => void;
}

/** Entries cannot be in the future, so it stops at the current month. */
export function MonthSwitcher({ month, onChange }: MonthSwitcherProps) {
  return (
    <div className="month-switcher">
      <button
        className="button button-quiet"
        onClick={() => onChange(addMonths(month, -1))}
        aria-label="Previous month"
      >
        ‹
      </button>
      <h2 aria-live="polite">{formatMonth(month)}</h2>
      <button
        className="button button-quiet"
        onClick={() => onChange(addMonths(month, 1))}
        disabled={month >= currentMonth()}
        aria-label="Next month"
      >
        ›
      </button>
    </div>
  );
}
