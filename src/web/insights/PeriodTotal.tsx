import { sum } from '../../money/index.ts';
import type { SpendingEntry } from '../../shared/api.ts';
import { formatRupees } from '../format.ts';
import { formatPeriod } from './formatPeriod.ts';
import { getCost } from './groups.ts';
import { getEarlierPeriod, type Period } from './periods.ts';
import { useInsights } from './useInsights.ts';

interface PeriodTotalProps {
  period: Period;
  spending: SpendingEntry[];
}

/** The total, compared with the same days of the month before. */
export function PeriodTotal({ period, spending }: PeriodTotalProps) {
  const earlierPeriod = getEarlierPeriod(period);
  const earlier = useInsights(earlierPeriod);
  const total = sum(spending.map(getCost));
  const isReady = earlierPeriod && earlier.data && !earlier.isPlaceholderData;

  return (
    <p className="month-spending">
      <strong className="closed-total">{formatRupees(total)}</strong>
      <span className="muted">
        {isReady &&
          compare(total, sum(earlier.data.spending.map(getCost)), formatPeriod(earlierPeriod))}
      </span>
    </p>
  );
}

function compare(total: number, earlier: number, name: string): string {
  if (total === earlier) return `the same as ${name}`;
  const difference = formatRupees(Math.abs(total - earlier));
  return `${difference} ${total > earlier ? 'more' : 'less'} than ${name}`;
}
