import { useState } from 'react';
import type { Lists } from '../../shared/api.ts';
import type { AnyDraft } from './draft.ts';
import { ExpenseForm } from './ExpenseForm.tsx';
import { MoneyInForm } from './MoneyInForm.tsx';
import { SavingsForm } from './SavingsForm.tsx';
import { TransferForm } from './TransferForm.tsx';
import { TreatForm } from './TreatForm.tsx';

interface EntryFormProps {
  lists: Lists;
  initialDraft: AnyDraft;
}

/** The right form for the type of entry. A new expense can still turn into a treat. */
export function EntryForm({ lists, initialDraft }: EntryFormProps) {
  const [draft, setDraft] = useState(initialDraft);
  const switchable = draft.version === 0 ? { onSwitch: setDraft } : {};

  switch (draft.type) {
    case 'expense':
      return <ExpenseForm lists={lists} initialDraft={draft} {...switchable} />;
    case 'treat':
      return <TreatForm lists={lists} initialDraft={draft} {...switchable} />;
    case 'money_in':
      return <MoneyInForm lists={lists} initialDraft={draft} />;
    case 'savings':
      return <SavingsForm lists={lists} initialDraft={draft} />;
    case 'transfer':
      return <TransferForm lists={lists} initialDraft={draft} />;
  }
}
