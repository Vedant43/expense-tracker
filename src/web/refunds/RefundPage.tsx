import type { ExpenseEntry, Lists } from '../../shared/api.ts';
import { QueryStatus } from '../components/QueryStatus.tsx';
import { SavedEntryPage } from '../entries/SavedEntryPage.tsx';
import { RefundForm } from './RefundForm.tsx';
import { useRefunds } from './useRefunds.ts';

export function RefundPage() {
  return (
    <SavedEntryPage title="Refund">
      {(entry, lists) =>
        entry.type === 'expense' ? (
          <NewRefund expense={entry} lists={lists} />
        ) : (
          <p>Only an expense can be refunded.</p>
        )
      }
    </SavedEntryPage>
  );
}

function NewRefund({ expense, lists }: { expense: ExpenseEntry; lists: Lists }) {
  const refunds = useRefunds(expense.id);
  if (!refunds.data) {
    return <QueryStatus error={refunds.error} onRetry={() => void refunds.refetch()} />;
  }
  return <RefundForm expense={expense} refunds={refunds.data} lists={lists} />;
}
