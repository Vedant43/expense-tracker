import type { MonthSpending } from '../../shared/api.ts';
import { formatMonth, formatRupees, formatShortMonth, formatShortRupees } from '../format.ts';

interface SpendingTrendProps {
  months: MonthSpending[];
  selectedMonth: string;
  onSelect: (month: string) => void;
}

/** One bar per month. Every bar shows its amount and opens its month. */
export function SpendingTrend({ months, selectedMonth, onSelect }: SpendingTrendProps) {
  const highest = Math.max(1, ...months.map(({ spending }) => spending));

  return (
    <section className="card">
      <h2>Spending over six months</h2>
      <ol className="trend">
        {months.map(({ month, spending }) => (
          <li key={month}>
            <button
              className="trend-month"
              onClick={() => onSelect(month)}
              aria-label={`${formatMonth(month)}: ${formatRupees(spending)}`}
              aria-current={month === selectedMonth}
              title={formatRupees(spending)}
            >
              <span>{formatShortRupees(spending)}</span>
              <span className="trend-track">
                {/* Refunds can make a month negative, which has no height. */}
                <span
                  className="trend-bar"
                  style={{ height: `${(Math.max(0, spending) / highest) * 100}%` }}
                />
              </span>
              <span>{formatShortMonth(month)}</span>
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}
