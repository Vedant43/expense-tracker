import type { ReactNode, SubmitEvent } from 'react';
import { formatRupees } from '../format.ts';
import { parseAmount } from './draft.ts';
import { SimilarEntrySheet, type SimilarEntrySheetProps } from './SimilarEntrySheet.tsx';

interface FormState {
  save: () => void;
  isSaving: boolean;
  problem: string | undefined;
  /** Set while asking about a saved entry that says nearly the same. */
  similar?: SimilarEntrySheetProps | null;
}

interface EntryFormLayoutProps {
  form: FormState;
  /** As typed, to show on the Save button. */
  amount: string;
  /** Shown above the Save button. */
  summary?: ReactNode;
  children: ReactNode;
}

/** Keeps Save, and the reason a save failed, always in view. */
export function EntryFormLayout({ form, amount, summary, children }: EntryFormLayoutProps) {
  const { isSaving, problem, similar } = form;

  function handleSubmit(event: SubmitEvent) {
    event.preventDefault();
    form.save();
  }

  return (
    <>
      <form className="entry-form" onSubmit={handleSubmit}>
        {children}
        <div className="form-footer">
          {summary}
          {problem && (
            <p className="problem" role="alert">
              {problem}
            </p>
          )}
          <button className="button" disabled={isSaving}>
            {isSaving ? 'Saving…' : saveLabel(amount)}
          </button>
        </div>
      </form>
      {similar && <SimilarEntrySheet {...similar} />}
    </>
  );
}

function saveLabel(typedAmount: string): string {
  const amount = parseAmount(typedAmount);
  return Number.isInteger(amount) && amount > 0 ? `Save ${formatRupees(amount)}` : 'Save';
}
