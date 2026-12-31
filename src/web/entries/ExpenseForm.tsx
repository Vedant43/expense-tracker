import type { ExpenseEntry, Lists } from '../../shared/api.ts';
import { SentenceText } from '../components/SentenceText.tsx';
import { AccountPicker } from './AccountPicker.tsx';
import { AmountField } from './AmountField.tsx';
import { DateTimeField } from './DateTimeField.tsx';
import type { Draft } from './draft.ts';
import { EntryFormLayout } from './EntryFormLayout.tsx';
import { NotesField } from './NotesField.tsx';
import { SubcategoryPicker } from './SubcategoryPicker.tsx';
import { useEntryForm } from './useEntryForm.ts';

interface ExpenseFormProps {
  lists: Lists;
  initialDraft: Draft<ExpenseEntry>;
}

export function ExpenseForm({ lists, initialDraft }: ExpenseFormProps) {
  const { draft, change, save, isSaving, problem, isInvalid } = useEntryForm(initialDraft);

  return (
    <EntryFormLayout onSave={save} amount={draft.amount} isSaving={isSaving} problem={problem}>
      <AmountField
        value={draft.amount}
        onChange={(amount) => change({ amount })}
        invalid={isInvalid('amount')}
      />
      <SubcategoryPicker
        kind="expense"
        categories={lists.categories}
        selectedId={draft.subcategoryId}
        onSelect={(subcategoryId) => change({ subcategoryId })}
        invalid={isInvalid('subcategoryId')}
      />
      <p className="sentence">
        Paid from{' '}
        <AccountPicker
          label="Paid from"
          accounts={lists.accounts}
          selectedId={draft.accountId ?? ''}
          onSelect={(accountId) => change({ accountId })}
          invalid={isInvalid('accountId')}
        />{' '}
        at{' '}
        <SentenceText
          label="Place"
          value={draft.place}
          onChange={(place) => change({ place })}
          maxLength={200}
          suggestions={lists.suggestions.places}
        />
        <br />
        on{' '}
        <DateTimeField
          value={draft.happenedAt}
          onChange={(happenedAt) => change({ happenedAt })}
          invalid={isInvalid('happenedAt')}
        />
        <br />
        for{' '}
        <SentenceText
          label="Description"
          value={draft.description}
          onChange={(description) => change({ description })}
          maxLength={200}
          suggestions={lists.suggestions.descriptions}
        />
      </p>
      <NotesField value={draft.notes} onChange={(notes) => change({ notes })} />
    </EntryFormLayout>
  );
}
