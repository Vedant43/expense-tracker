import { useState } from 'react';
import { Link } from 'react-router';
import { sum } from '../../money/index.ts';
import type { SpendingEntry } from '../../shared/api.ts';
import { ChoiceChips } from '../components/ChoiceChips.tsx';
import { formatRupees, formatShortDay } from '../format.ts';
import { getEntriesAddress } from './entriesAddress.ts';
import { formatPeriod } from './formatPeriod.ts';
import { getCost } from './groups.ts';
import { cutPeriod, getSteps, type Period, type Step } from './periods.ts';

const STEP_NAMES: Record<Step, string> = { day: 'Daily', week: 'Weekly', month: 'Monthly' };

interface SpendingChartProps {
  period: Period;
  spending: SpendingEntry[];
}

/** One bar per day, week or month. Tapping one shows its amount and its entries. */
export function SpendingChart({ period, spending }: SpendingChartProps) {
  const steps = getSteps(period);
  const [chosenStep, setChosenStep] = useState<Step>();
  const [chosenStart, setChosenStart] = useState<string>();
  const step = chosenStep && steps.includes(chosenStep) ? chosenStep : steps[0]!;

  const bars = cutPeriod(period, step).map((piece) => {
    const isInside = ({ entry }: SpendingEntry) => {
      const date = entry.happenedAt.slice(0, 10);
      return date >= piece.from && date <= piece.to;
    };
    return { ...piece, amount: sum(spending.filter(isInside).map(getCost)) };
  });
  const highest = Math.max(1, ...bars.map(({ amount }) => amount));
  const chosen = bars.find(({ from }) => from === chosenStart);

  return (
    <section aria-label="Spending over time">
      {steps.length > 1 && (
        <ChoiceChips
          label="One bar for each"
          className="quiet-legend"
          choices={steps.map((id) => ({ id, name: STEP_NAMES[id] }))}
          selectedId={step}
          onSelect={setChosenStep}
        />
      )}
      <p className="chart-reading" aria-live="polite">
        {chosen ? (
          <>
            {formatPeriod(chosen)}: {formatRupees(chosen.amount)}{' '}
            <Link to={getEntriesAddress(chosen)}>See entries</Link>
          </>
        ) : (
          <span className="muted">Tap a bar to see its amount.</span>
        )}
      </p>
      <div className="chart">
        {bars.map(({ from, to, amount }) => (
          <button
            key={from}
            onClick={() => setChosenStart(from)}
            aria-pressed={from === chosenStart}
            aria-label={`${formatPeriod({ from, to })}: ${formatRupees(amount)}`}
          >
            {/* Refunds can make a day negative, which has no height. */}
            <span style={{ height: `${(Math.max(0, amount) / highest) * 100}%` }} />
          </button>
        ))}
      </div>
      <p className="chart-ends">
        <span>{formatShortDay(period.from)}</span>
        <span>{formatShortDay(period.to)}</span>
      </p>
    </section>
  );
}
