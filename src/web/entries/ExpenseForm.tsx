import type { ExpenseEntry, Lists } from '../../shared/api.ts';
import { TextField } from '../components/TextField.tsx';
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
    <EntryFormLayout onSave={save} isSaving={isSaving} problem={problem}>
      <AmountField
        value={draft.amount}
        onChange={(amount) => change({ amount })}
        invalid={isInvalid('amount')}
      />
      <AccountPicker
        label="Paid from"
        accounts={lists.accounts}
        selectedId={draft.accountId}
        onSelect={(accountId) => change({ accountId })}
        invalid={isInvalid('accountId')}
      />
      <SubcategoryPicker
        kind="expense"
        categories={lists.categories}
        selectedId={draft.subcategoryId}
        onSelect={(subcategoryId) => change({ subcategoryId })}
        invalid={isInvalid('subcategoryId')}
      />
      <TextField
        label="Description (optional)"
        value={draft.description}
        onChange={(description) => change({ description })}
        maxLength={200}
        suggestions={lists.suggestions.descriptions}
      />
      <TextField
        label="Place (optional)"
        value={draft.place}
        onChange={(place) => change({ place })}
        maxLength={200}
        suggestions={lists.suggestions.places}
      />
      <DateTimeField
        value={draft.happenedAt}
        onChange={(happenedAt) => change({ happenedAt })}
        invalid={isInvalid('happenedAt')}
      />
      <details className="more">
        <summary>More details</summary>
        <NotesField value={draft.notes} onChange={(notes) => change({ notes })} />
      </details>
    </EntryFormLayout>
  );
}
