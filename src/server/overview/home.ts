import { balances, month as periodOf, report, spendingByDay } from '../../money/index.ts';
import type { HomeSummary } from '../../shared/api.ts';
import { addMonths } from '../../shared/months.ts';
import type { Transaction } from '../database/connection.ts';
import { getCosts, loadLedger } from './ledger.ts';

const TREND_MONTHS = 6;

export async function getHomeSummary(
  tx: Transaction,
  month: string,
  currentMonth: string,
): Promise<HomeSummary> {
  const { entries, ledger } = await loadLedger(tx);
  const { spending, moneyIn, netContributions, netCashFlow } = report(ledger, periodOf(month));
  const monthEntries = entries.filter((entry) => entry.happenedAt.startsWith(month));
  const { owedToMe, iOwe } = balances(ledger).total;

  return {
    month,
    spending,
    moneyIn,
    netContributions,
    netCashFlow,
    owedToMe,
    iOwe,
    trend: getTrendMonths(month, currentMonth).map((trendMonth) => ({
      month: trendMonth,
      spending: report(ledger, periodOf(trendMonth)).spending,
    })),
    days: [...spendingByDay(ledger, periodOf(month))].map(([date, spending]) => ({
      date,
      spending,
    })),
    entries: monthEntries,
    costs: getCosts(ledger, monthEntries),
  };
}

/** Shows the latest six months, unless an older month is chosen. Then it ends there. */
function getTrendMonths(month: string, currentMonth: string): string[] {
  const oldestShown = addMonths(currentMonth, 1 - TREND_MONTHS);
  const isRecent = month >= oldestShown && month <= currentMonth;
  const lastMonth = isRecent ? currentMonth : month;
  return Array.from({ length: TREND_MONTHS }, (_, index) =>
    addMonths(lastMonth, index + 1 - TREND_MONTHS),
  );
}
