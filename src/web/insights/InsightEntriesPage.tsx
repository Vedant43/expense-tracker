import type { Costs, Lists, SpendingEntry } from '../../shared/api.ts';
import { sum } from '../../money/index.ts';
import { PageHeader } from '../components/PageHeader.tsx';
import { QueryStatus } from '../components/QueryStatus.tsx';
import { formatRupees } from '../format.ts';
import { AccountBook } from '../history/AccountBook.tsx';
import { useGoBack } from '../layout/useGoBack.ts';
import { useLists } from '../lists/useLists.ts';
import { getEntriesAddress } from './entriesAddress.ts';
import { formatPeriod, formatTimes } from './formatPeriod.ts';
import { getCost, getSlices, groupSpending, isGrouping, type Grouping } from './groups.ts';
import { GroupTable } from './GroupTable.tsx';
import type { Period } from './periods.ts';
import { useInsights } from './useInsights.ts';
import { usePeriodInAddress } from './usePeriodInAddress.ts';

/** The entries behind one figure on the Insights screen. */
export function InsightEntriesPage() {
  const { period, searchParams } = usePeriodInAddress();
  const by = searchParams.get('by');
  const groupId = searchParams.get('group');
  const group = isGrouping(by) && groupId !== null ? { grouping: by, id: groupId } : undefined;
  const insights = useInsights(period);
  const lists = useLists();

  function retry() {
    void insights.refetch();
    void lists.refetch();
  }

  if (!insights.data || !lists.data) {
    return <QueryStatus error={insights.error ?? lists.error} onRetry={retry} />;
  }
  return (
    <GroupEntries
      period={period}
      group={group}
      spending={insights.data.spending}
      lists={lists.data}
    />
  );
}

interface GroupEntriesProps {
  period: Period;
  group: { grouping: Grouping; id: string } | undefined;
  spending: SpendingEntry[];
  lists: Lists;
}

function GroupEntries({ period, group, spending, lists }: GroupEntriesProps) {
  const goBack = useGoBack();
  const findSlice = (item: SpendingEntry) =>
    group && getSlices(item, group.grouping, lists).find(({ id }) => id === group.id);
  const items = group ? spending.filter(findSlice) : spending;
  const total = sum(items.map((item) => findSlice(item)?.amount ?? getCost(item)));

  const entries = items.map(({ entry }) => entry);
  const costs: Costs = Object.fromEntries(items.map((item) => [item.entry.id, getCost(item)]));
  const isOnlyPart = total !== sum(items.map(getCost));
  const periodName = formatPeriod(period);
  const title = group ? items[0] && findSlice(items[0])?.name : periodName;

  return (
    <div className="insights">
      <PageHeader title={title ?? 'Nothing here'}>
        <button className="text-button" onClick={goBack}>
          Back
        </button>
      </PageHeader>
      <p className="month-spending">
        <strong className="closed-total">{formatRupees(total)}</strong>
        <span className="muted">
          {formatTimes(items.length)}
          {group && `, ${periodName}`}
        </span>
      </p>
      {group?.grouping === 'category' && (
        <GroupTable
          label="Subcategories"
          groups={groupSpending(items, 'subcategory', lists).filter(({ id }) =>
            isInCategory(lists, group.id, id),
          )}
          getAddress={({ id }) => getEntriesAddress(period, { grouping: 'subcategory', id })}
        />
      )}
      {isOnlyPart && (
        <p className="muted">
          Some of these also cover other categories. Only the part for this one is in the total.
        </p>
      )}
      <AccountBook
        history={{ entries, costs, payments: [], refunds: [], hasMore: false }}
        lists={lists}
      />
    </div>
  );
}

function isInCategory({ categories }: Lists, categoryId: string, subcategoryId: string): boolean {
  const category = categories.find(({ id }) => id === categoryId);
  return category?.subcategories.some(({ id }) => id === subcategoryId) ?? false;
}
