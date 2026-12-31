import { Navigate, useParams } from 'react-router';
import type { Lists } from '../../shared/api.ts';
import { QueryStatus } from '../components/QueryStatus.tsx';
import { useLists } from '../lists/useLists.ts';
import type { AnyDraft } from './draft.ts';
import { EntryForm } from './EntryForm.tsx';
import { EntryPageLayout } from './EntryPageLayout.tsx';
import {
  newExpenseDraft,
  newMoneyInDraft,
  newSavingsDraft,
  newTransferDraft,
} from './newDrafts.ts';
import { UsualExpenses } from './UsualExpenses.tsx';

interface NewEntryKind {
  title: string;
  createDraft: (lists: Lists) => AnyDraft;
}

const KINDS: Record<string, NewEntryKind> = {
  expense: { title: 'Expense', createDraft: newExpenseDraft },
  money_in: { title: 'Money In', createDraft: newMoneyInDraft },
  savings: { title: 'Savings & Investments', createDraft: newSavingsDraft },
  transfer: { title: 'Transfer', createDraft: newTransferDraft },
};

export function NewEntryPage() {
  const { type = '' } = useParams();
  const lists = useLists();
  const kind = KINDS[type];
  if (!kind) return <Navigate to="/" replace />;

  return (
    <EntryPageLayout title={kind.title}>
      {lists.data ? (
        <>
          {type === 'expense' && <UsualExpenses lists={lists.data} />}
          <EntryForm lists={lists.data} initialDraft={kind.createDraft(lists.data)} />
        </>
      ) : (
        <QueryStatus error={lists.error} onRetry={() => void lists.refetch()} />
      )}
    </EntryPageLayout>
  );
}
