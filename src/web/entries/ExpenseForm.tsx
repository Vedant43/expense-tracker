import { useState } from 'react';
import { ME } from '../../money/index.ts';
import type { ExpenseEntry, Lists } from '../../shared/api.ts';
import { MoreDetails } from '../components/MoreDetails.tsx';
import { NameChips } from '../components/NameChips.tsx';
import { SentenceText } from '../components/SentenceText.tsx';
import { LoanPicker } from '../loans/LoanPicker.tsx';
import { OverpaidSheet } from '../people/OverpaidSheet.tsx';
import { PeoplePicker } from '../people/PeoplePicker.tsx';
import { AccountPicker } from './AccountPicker.tsx';
import { AmountField } from './AmountField.tsx';
import { DateTimeField } from './DateTimeField.tsx';
import type { AnyDraft, Draft } from './draft.ts';
import { EntryFormLayout } from './EntryFormLayout.tsx';
import { ExpenseDetails, hasDetails } from './ExpenseDetails.tsx';
import { PlacePicker } from './PlacePicker.tsx';
import { PayModeChips, type PayChoice } from './PayModeChips.tsx';
import {
  getOthers,
  getPayMode,
  resizeSplit,
  splitBetween,
  toTotal,
  type PayMode,
} from './splitDraft.ts';
import { SplitSummary } from './SplitSummary.tsx';
import { SplitTable } from './SplitTable.tsx';
import { SubcategoryPicker } from './SubcategoryPicker.tsx';
import { toTreatDraft } from './switchDraft.ts';
import { useEntryForm } from './useEntryForm.ts';

interface ExpenseFormProps {
  lists: Lists;
  initialDraft: Draft<ExpenseEntry>;
  /** Given while the expense can still become a treat. */
  onSwitch?: (draft: AnyDraft) => void;
}

const INSTALLMENT_SUBCATEGORIES = ['EMI', 'Education Loan'];

/** Loans are offered only where they make sense, to keep the everyday form short. */
function isInstallment({ categories }: Lists, subcategoryId: string): boolean {
  const subcategory = categories
    .flatMap(({ subcategories }) => subcategories)
    .find(({ id }) => id === subcategoryId);
  return subcategory !== undefined && INSTALLMENT_SUBCATEGORIES.includes(subcategory.name);
}

export function ExpenseForm({ lists, initialDraft, onSwitch }: ExpenseFormProps) {
  const form = useEntryForm(initialDraft);
  const { draft, change, save, isSaving, problem, isInvalid } = form;
  const [payMode, setPayMode] = useState<PayMode>(() => getPayMode(initialDraft));
  const others = getOthers(draft);
  const iPay = draft.split?.find(({ person }) => person === ME)?.paid !== 0;

  const offersLoans = draft.loanId !== null || isInstallment(lists, draft.subcategoryId);
  const loanPicker = (
    <LoanPicker
      loans={lists.loans}
      selectedId={draft.loanId}
      onSelect={(loanId) => change({ loanId })}
      invalid={isInvalid('loanId')}
    />
  );

  function changeAmount(amount: string) {
    const split = draft.split && resizeSplit(draft.split, payMode, draft.amount, amount);
    change({ amount, split });
  }

  function choosePeople(ids: string[]) {
    const mode = ids.length === 0 ? 'own' : payMode;
    setPayMode(mode);
    change(splitBetween(ids, mode, draft.amount));
  }

  function choosePayMode(choice: PayChoice) {
    if (choice === 'theirs') {
      onSwitch?.(toTreatDraft(draft));
      return;
    }
    setPayMode(choice);
    change(splitBetween(others, choice, draft.amount));
  }

  return (
    <>
      <EntryFormLayout
        onSave={save}
        amount={draft.amount}
        isSaving={isSaving}
        problem={problem}
        summary={
          others.length > 0 && (
            <SplitSummary
              people={lists.people}
              total={toTotal(draft.amount)}
              mode={payMode}
              split={draft.split}
            />
          )
        }
      >
        {others.length > 0 && (
          <p className="amount-note">{payMode === 'own' ? 'My amount' : 'Whole bill'}</p>
        )}
        <AmountField value={draft.amount} onChange={changeAmount} invalid={isInvalid('amount')} />
        <SubcategoryPicker
          kind="expense"
          categories={lists.categories}
          selectedId={draft.subcategoryId}
          onSelect={(subcategoryId) => change({ subcategoryId })}
          invalid={isInvalid('subcategoryId')}
        />
        {offersLoans && loanPicker}
        <p className="sentence">
          {iPay && (
            <>
              Paid from{' '}
              <AccountPicker
                label="Paid from"
                accounts={lists.accounts}
                selectedId={draft.accountId ?? ''}
                onSelect={(accountId) => change({ accountId })}
                invalid={isInvalid('accountId')}
              />{' '}
            </>
          )}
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
        <PlacePicker
          recentPlaces={lists.suggestions.places}
          place={draft.place}
          onChange={(place) => change({ place })}
        />

        <NameChips
          title="Tags"
          addLabel="New tag"
          recent={lists.suggestions.tags}
          selected={draft.tags}
          onChange={(tags) => change({ tags })}
        />
        <MoreDetails
          summary="More details"
          startsOpen={others.length > 0 || hasDetails(initialDraft)}
        >
          <PeoplePicker
            people={lists.people}
            selectedIds={others}
            onChange={choosePeople}
            invalid={isInvalid('people')}
          />
          {others.length > 0 && (
            <PayModeChips
              selected={payMode}
              onSelect={choosePayMode}
              offerTheirTreat={onSwitch !== undefined}
            />
          )}
          {payMode === 'cover' && draft.split && (
            <SplitTable
              people={lists.people}
              amount={draft.amount}
              split={draft.split}
              onChange={(split) => change({ split })}
              invalid={isInvalid('split')}
            />
          )}
          {/* Still in reach after EMI was renamed in Settings. */}
          {!offersLoans && lists.loans.length > 0 && loanPicker}
          <ExpenseDetails
            lists={lists}
            draft={draft}
            change={change}
            onChangeAmount={changeAmount}
            isInvalid={isInvalid}
          />
        </MoreDetails>
      </EntryFormLayout>
      {form.overpayments && (
        <OverpaidSheet
          questions={form.overpayments}
          lists={lists}
          onChoose={form.saveWithChoices}
          onClose={form.dismissProblem}
        />
      )}
    </>
  );
}
