import { Link, Navigate, useParams } from 'react-router';
import type { Lists } from '../../shared/api.ts';
import { PageHeader } from '../components/PageHeader.tsx';
import { QueryStatus } from '../components/QueryStatus.tsx';
import { useLists } from '../lists/useLists.ts';
import type { AnyDraft } from './draft.ts';
import { EntryForm } from './EntryForm.tsx';
import { newExpenseDraft, newMoneyInDraft, newTransferDraft } from './newDrafts.ts';

interface NewEntryKind {
  title: string;
  createDraft: (lists: Lists) => AnyDraft;
}

const KINDS: Record<string, NewEntryKind> = {
  expense: { title: 'Expense', createDraft: newExpenseDraft },
  money_in: { title: 'Money In', createDraft: newMoneyInDraft },
  transfer: { title: 'Transfer', createDraft: newTransferDraft },
};

export function NewEntryPage() {
  const { type = '' } = useParams();
  const lists = useLists();
  const kind = KINDS[type];
  if (!kind) return <Navigate to="/" replace />;

  return (
    <main className="app-content">
      <PageHeader title={kind.title}>
        <Link to="/">Cancel</Link>
      </PageHeader>
      {lists.data ? (
        <EntryForm lists={lists.data} initialDraft={kind.createDraft(lists.data)} />
      ) : (
        <QueryStatus error={lists.error} onRetry={() => void lists.refetch()} />
      )}
    </main>
  );
}
