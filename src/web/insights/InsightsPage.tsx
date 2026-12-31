import type { Insights, Lists } from '../../shared/api.ts';
import { PageHeader } from '../components/PageHeader.tsx';
import { QueryStatus } from '../components/QueryStatus.tsx';
import { SentenceSelect } from '../components/SentenceSelect.tsx';
import { useLists } from '../lists/useLists.ts';
import { getEntriesAddress } from './entriesAddress.ts';
import { GROUPINGS, groupSpending, isGrouping, type Grouping } from './groups.ts';
import { GroupTable } from './GroupTable.tsx';
import { Habits } from './Habits.tsx';
import { OtherMoney } from './OtherMoney.tsx';
import { PeriodPicker } from './PeriodPicker.tsx';
import type { Period } from './periods.ts';
import { PeriodTotal } from './PeriodTotal.tsx';
import { SpendingChart } from './SpendingChart.tsx';
import { useInsights } from './useInsights.ts';
import { usePeriodInAddress } from './usePeriodInAddress.ts';
import { WhenTable } from './WhenTable.tsx';

export function InsightsPage() {
  const { period, searchParams, setInAddress } = usePeriodInAddress();
  const by = searchParams.get('by');
  const insights = useInsights(period);
  const lists = useLists();

  function retry() {
    void insights.refetch();
    void lists.refetch();
  }

  return (
    <div className="insights">
      <PageHeader title="Insights" />
      <PeriodPicker period={period} onChange={(changed) => setInAddress({ ...changed })} />
      {insights.data && lists.data ? (
        <div aria-busy={insights.isPlaceholderData}>
          <Overview
            period={period}
            insights={insights.data}
            lists={lists.data}
            grouping={isGrouping(by) ? by : 'category'}
            onChangeGrouping={(grouping) => setInAddress({ by: grouping })}
          />
        </div>
      ) : (
        <QueryStatus error={insights.error ?? lists.error} onRetry={retry} />
      )}
    </div>
  );
}

interface OverviewProps {
  period: Period;
  insights: Insights;
  lists: Lists;
  grouping: Grouping;
  onChangeGrouping: (grouping: string) => void;
}

function Overview({ period, insights, lists, grouping, onChangeGrouping }: OverviewProps) {
  const { spending, moneyIn, savings } = insights;
  return (
    <>
      <PeriodTotal period={period} spending={spending} />
      <SpendingChart period={period} spending={spending} />
      <section>
        <h2 className="group-heading">
          Spending by{' '}
          <SentenceSelect
            label="Spending by"
            choices={GROUPINGS.map((id) => ({ id, name: id }))}
            selectedId={grouping}
            onSelect={onChangeGrouping}
            invalid={false}
          />
        </h2>
        <GroupTable
          label={`Spending by ${grouping}`}
          groups={groupSpending(spending, grouping, lists)}
          getAddress={({ id }) => getEntriesAddress(period, { grouping, id })}
        />
        {(grouping === 'person' || grouping === 'tag') && (
          <p className="muted">
            An expense with two {grouping === 'person' ? 'people' : 'tags'} appears under both, so
            these can add up to more than the total.
          </p>
        )}
      </section>
      <WhenTable period={period} groups={groupSpending(spending, 'when', lists)} />
      <Habits period={period} spending={spending} lists={lists} />
      <OtherMoney moneyIn={moneyIn} savings={savings} lists={lists} />
    </>
  );
}
