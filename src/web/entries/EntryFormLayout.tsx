import type { ReactNode, SubmitEvent } from 'react';
import { formatRupees } from '../format.ts';
import { parseAmount } from './draft.ts';

interface EntryFormLayoutProps {
  onSave: () => void;
  /** As typed, to show on the Save button. */
  amount: string;
  isSaving: boolean;
  problem: string | undefined;
  /** Shown above the Save button. */
  summary?: ReactNode;
  children: ReactNode;
}

/** Keeps Save, and the reason a save failed, always in view. */
export function EntryFormLayout({
  onSave,
  amount,
  isSaving,
  problem,
  summary,
  children,
}: EntryFormLayoutProps) {
  function handleSubmit(event: SubmitEvent) {
    event.preventDefault();
    onSave();
  }

  return (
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
  );
}

function saveLabel(typedAmount: string): string {
  const amount = parseAmount(typedAmount);
  return Number.isInteger(amount) && amount > 0 ? `Save ${formatRupees(amount)}` : 'Save';
}
