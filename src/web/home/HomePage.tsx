import { Link } from 'react-router';
import { MonthSwitcher } from '../components/MonthSwitcher.tsx';
import { PageHeader } from '../components/PageHeader.tsx';
import { QueryStatus } from '../components/QueryStatus.tsx';
import { useMonthInAddress } from '../components/useMonthInAddress.ts';
import { useLists } from '../lists/useLists.ts';
import { MonthTotals } from './MonthTotals.tsx';
import { RecentEntries } from './RecentEntries.tsx';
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
      <PageHeader title="Hisaab">
        <Link to="/settings">Settings</Link>
      </PageHeader>
      <MonthSwitcher month={month} onChange={setMonth} />
      {home.data && lists.data ? (
        <div className="home" aria-busy={home.isPlaceholderData}>
          <MonthTotals summary={home.data} />
          <SpendingTrend months={home.data.trend} selectedMonth={month} onSelect={setMonth} />
          <RecentEntries entries={home.data.recentEntries} lists={lists.data} />
        </div>
      ) : (
        <QueryStatus error={home.error ?? lists.error} onRetry={retry} />
      )}
    </>
  );
}
