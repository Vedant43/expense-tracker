import type { Lists } from '../../shared/api.ts';
import type { AnyDraft } from './draft.ts';
import { ExpenseForm } from './ExpenseForm.tsx';
import { MoneyInForm } from './MoneyInForm.tsx';
import { TransferForm } from './TransferForm.tsx';
import { TreatForm } from './TreatForm.tsx';

interface EntryFormProps {
  lists: Lists;
  initialDraft: AnyDraft;
}

/** The right form for the type of entry. */
export function EntryForm({ lists, initialDraft }: EntryFormProps) {
  switch (initialDraft.type) {
    case 'expense':
      return <ExpenseForm lists={lists} initialDraft={initialDraft} />;
    case 'treat':
      return <TreatForm lists={lists} initialDraft={initialDraft} />;
    case 'money_in':
      return <MoneyInForm lists={lists} initialDraft={initialDraft} />;
    case 'transfer':
      return <TransferForm lists={lists} initialDraft={initialDraft} />;
  }
}
