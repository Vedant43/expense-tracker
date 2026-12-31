import type { HomeSummary } from '../../shared/api.ts';
import { formatRupees } from '../format.ts';
import { localNow } from '../localTime.ts';

export function MonthTotals({ summary }: { summary: HomeSummary }) {
  const today = localNow();
  const isCurrentMonth = today.startsWith(summary.month);
  const hasDebts = summary.owedToMe > 0 || summary.iOwe > 0;

  return (
    <section aria-label="Totals">
      <p className="month-spending">
        <strong className="closed-total">{formatRupees(summary.spending)}</strong>
        <span className="muted">
          {isCurrentMonth ? `spent in ${Number(today.slice(8, 10))} days` : 'spent'}
        </span>
      </p>
      <dl className="totals">
        <Total label="Money In" amount={summary.moneyIn} />
        <Total label="Savings" amount={summary.netContributions} />
        <Total label="Net cash flow" amount={summary.netCashFlow} />
      </dl>
      {hasDebts && (
        <dl className="totals">
          <Total label="Owed to me" amount={summary.owedToMe} />
          <Total label="I owe" amount={summary.iOwe} />
        </dl>
      )}
    </section>
  );
}

function Total({ label, amount }: { label: string; amount: number }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{formatRupees(amount)}</dd>
    </div>
  );
}
