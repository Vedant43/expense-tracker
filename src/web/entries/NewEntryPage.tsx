import { Link, Navigate, useParams } from 'react-router';
import type { Lists } from '../../shared/api.ts';
import { PageHeader } from '../components/PageHeader.tsx';
import { QueryStatus } from '../components/QueryStatus.tsx';
import { useLists } from '../lists/useLists.ts';
import { ExpenseForm } from './ExpenseForm.tsx';
import { newExpenseDraft } from './newDrafts.ts';

const TITLES: Record<string, string> = { expense: 'Expense' };

export function NewEntryPage() {
  const { type = '' } = useParams();
  const lists = useLists();
  const title = TITLES[type];
  if (!title) return <Navigate to="/" replace />;

  return (
    <main className="app-content">
      <PageHeader title={title}>
        <Link to="/">Cancel</Link>
      </PageHeader>
      {lists.data ? (
        <NewEntryForm lists={lists.data} />
      ) : (
        <QueryStatus error={lists.error} onRetry={() => void lists.refetch()} />
      )}
    </main>
  );
}

function NewEntryForm({ lists }: { lists: Lists }) {
  return <ExpenseForm lists={lists} initialDraft={newExpenseDraft(lists)} />;
}
