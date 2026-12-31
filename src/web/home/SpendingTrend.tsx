import type { MonthSpending } from '../../shared/api.ts';
import { formatMonth, formatRupees, formatShortMonth } from '../format.ts';

interface SpendingTrendProps {
  months: MonthSpending[];
  selectedMonth: string;
  onSelect: (month: string) => void;
}

/** One bar per month. Every bar shows its amount and opens its month. */
export function SpendingTrend({ months, selectedMonth, onSelect }: SpendingTrendProps) {
  const highest = Math.max(1, ...months.map(({ spending }) => spending));

  return (
    <section className="trend">
      <h2>Six months</h2>
      {months.map(({ month, spending }) => (
        <button
          key={month}
          className="trend-month"
          onClick={() => onSelect(month)}
          aria-label={`${formatMonth(month)}: ${formatRupees(spending)}`}
          aria-current={month === selectedMonth}
        >
          <span>{formatShortMonth(month)}</span>
          {/* Refunds can make a month negative, which has no length. */}
          <span
            className="trend-bar"
            style={{ width: `${(Math.max(0, spending) / highest) * 100}%` }}
          />
          <span>{formatRupees(spending)}</span>
        </button>
      ))}
    </section>
  );
}
