import type { HomeSummary } from '../../shared/api.ts';
import { formatRupees } from '../format.ts';

export function MonthTotals({ summary }: { summary: HomeSummary }) {
  return (
    <section className="card" aria-label="Totals">
      <dl className="totals">
        <Total label="My spending" amount={summary.spending} size="large" />
        <Total label="Money In" amount={summary.moneyIn} size="medium" />
        <Total label="Savings & Investments" amount={summary.netContributions} size="medium" />
      </dl>
      <dl className="totals totals-secondary">
        <Total label="Net cash flow" amount={summary.netCashFlow} />
        <Total label="Owed to me" amount={summary.owedToMe} />
        <Total label="I owe" amount={summary.iOwe} />
      </dl>
    </section>
  );
}

interface TotalProps {
  label: string;
  amount: number;
  size?: 'small' | 'medium' | 'large';
}

function Total({ label, amount, size = 'small' }: TotalProps) {
  return (
    <div className={`total total-${size}`}>
      <dt>{label}</dt>
      <dd>{formatRupees(amount)}</dd>
    </div>
  );
}
