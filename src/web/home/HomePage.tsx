import { Link, useSearchParams } from 'react-router';
import type { HomeSummary, Lists } from '../../shared/api.ts';
import { Icon } from '../components/Icon.tsx';
import { MonthSwitcher } from '../components/MonthSwitcher.tsx';
import { QueryStatus } from '../components/QueryStatus.tsx';
import { useMonthInAddress } from '../components/useMonthInAddress.ts';
import { UsualExpenses } from '../entries/UsualExpenses.tsx';
import { useLists } from '../lists/useLists.ts';
import { defaultDate } from './calendar.ts';
import { DayPage } from './DayPage.tsx';
import { MonthCalendar } from './MonthCalendar.tsx';
import { MonthTotals } from './MonthTotals.tsx';
import { SpendingTrend } from './SpendingTrend.tsx';
import { useHome } from './useHome.ts';

export function HomePage() {
  const [month, setMonth] = useMonthInAddress();
  const home = useHome(month);
  const lists = useLists();

  function retry() {
    void home.refetch();
    void lists.refetch();
  }

  return (
    <>
      <h1 className="visually-hidden">Home</h1>
      <div className="home-header">
        <MonthSwitcher month={month} onChange={setMonth} />
        <Link className="icon-button" to="/settings" aria-label="Settings">
          <Icon name="gear" />
        </Link>
      </div>
      {home.data && lists.data ? (
        <div className="home" aria-busy={home.isPlaceholderData}>
          <MonthOverview summary={home.data} lists={lists.data} />
          <SpendingTrend months={home.data.trend} selectedMonth={month} onSelect={setMonth} />
        </div>
      ) : (
        <QueryStatus error={home.error ?? lists.error} onRetry={retry} />
      )}
    </>
  );
}

/** The month's totals and calendar, with the page of the chosen day. */
function MonthOverview({ summary, lists }: { summary: HomeSummary; lists: Lists }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get('day') ?? '';
  const { month, days, entries } = summary;
  const date = requested.startsWith(month) ? requested : defaultDate(month, days);

  return (
    <>
      <MonthTotals summary={summary} />
      <MonthCalendar
        month={month}
        days={days}
        selectedDate={date}
        // The day stays in the address, so going back returns to it.
        onSelect={(day) => setSearchParams({ month, day }, { replace: true })}
      />
      <DayPage
        date={date}
        spending={days.find((day) => day.date === date)?.spending ?? 0}
        entries={entries.filter((entry) => entry.happenedAt.startsWith(date))}
        costs={summary.costs}
        lists={lists}
      />
      <UsualExpenses lists={lists} />
    </>
  );
}
