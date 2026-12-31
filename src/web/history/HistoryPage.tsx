import { useState } from 'react';
import { ChoiceChips } from '../components/ChoiceChips.tsx';
import { Icon } from '../components/Icon.tsx';
import { MonthSwitcher } from '../components/MonthSwitcher.tsx';
import { PageHeader } from '../components/PageHeader.tsx';
import { QueryStatus } from '../components/QueryStatus.tsx';
import { useMonthInAddress } from '../components/useMonthInAddress.ts';
import { useLists } from '../lists/useLists.ts';
import { AccountBook } from './AccountBook.tsx';
import { useHistory } from './useHistory.ts';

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
  const history = useHistory({ month, type, text: text.trim() });
  const lists = useLists();
  const isSearching = text.trim() !== '';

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
        {isSearching ? (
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
