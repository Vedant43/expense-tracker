import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { ChoiceChips } from '../components/ChoiceChips.tsx';
import { Icon } from '../components/Icon.tsx';
import { MonthSwitcher } from '../components/MonthSwitcher.tsx';
import { PageHeader } from '../components/PageHeader.tsx';
import { QueryStatus } from '../components/QueryStatus.tsx';
import { useMonthInAddress } from '../components/useMonthInAddress.ts';
import { useLists } from '../lists/useLists.ts';
import { AccountBook } from './AccountBook.tsx';
import { NameFilter } from './NameFilter.tsx';
import { coversEveryMonth, useHistory } from './useHistory.ts';

const TYPE_CHOICES = [
  { id: '', name: 'All' },
  { id: 'expense', name: 'Expenses' },
  { id: 'money_in', name: 'Money In' },
  { id: 'savings', name: 'Savings' },
  { id: 'transfer', name: 'Transfers' },
  { id: 'treat', name: 'Treats' },
  { id: 'payment', name: 'Repayments' },
];

export function HistoryPage() {
  const [month, setMonth] = useMonthInAddress();
  const [type, setType] = useState('');
  const [text, setText] = useState('');
  // Kept in the address, so going back returns to the same filter.
  const [searchParams, setSearchParams] = useSearchParams();
  const place = searchParams.get('place') ?? '';
  const tag = searchParams.get('tag') ?? '';
  const filter = { text: text.trim(), place, tag };
  const history = useHistory({ month, type, ...filter });
  const lists = useLists();

  function choose(name: 'place' | 'tag', value: string) {
    setSearchParams(
      (current) => {
        if (value) current.set(name, value);
        else current.delete(name);
        return current;
      },
      { replace: true },
    );
  }

  function retry() {
    void history.refetch();
    void lists.refetch();
  }

  return (
    <>
      <PageHeader title="History" />
      <div className="history">
        <label className="search">
          <Icon name="search" />
          <input
            type="search"
            aria-label="Search"
            placeholder="Search names, places, tags"
            value={text}
            onChange={(event) => setText(event.target.value)}
            maxLength={100}
          />
        </label>
        <ChoiceChips label="Show" choices={TYPE_CHOICES} selectedId={type} onSelect={setType} />
        {lists.data && (
          <p className="history-filters">
            At{' '}
            <NameFilter
              label="Place"
              anyLabel="any place"
              names={lists.data.suggestions.places}
              selected={place}
              onSelect={(name) => choose('place', name)}
            />{' '}
            tagged{' '}
            <NameFilter
              label="Tag"
              anyLabel="anything"
              names={lists.data.suggestions.tags}
              selected={tag}
              onSelect={(name) => choose('tag', name)}
            />
          </p>
        )}
        {coversEveryMonth(filter) ? (
          <p className="muted">Searching every month</p>
        ) : (
          <MonthSwitcher month={month} onChange={setMonth} />
        )}
        {history.data && lists.data ? (
          <AccountBook history={history.data} lists={lists.data} />
        ) : (
          <QueryStatus error={history.error ?? lists.error} onRetry={retry} />
        )}
      </div>
    </>
  );
}
