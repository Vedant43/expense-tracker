import type { ReactNode, SubmitEvent } from 'react';

interface EntryFormLayoutProps {
  onSave: () => void;
  isSaving: boolean;
  problem: string | undefined;
  children: ReactNode;
}

/** Keeps Save, and the reason a save failed, always in view. */
export function EntryFormLayout({ onSave, isSaving, problem, children }: EntryFormLayoutProps) {
  function handleSubmit(event: SubmitEvent) {
    event.preventDefault();
    onSave();
  }

  return (
    <form className="form" onSubmit={handleSubmit}>
      {children}
      <div className="form-footer">
        {problem && (
          <p className="problem" role="alert">
            {problem}
          </p>
        )}
        <button className="button" disabled={isSaving}>
          {isSaving ? 'Saving…' : 'Save'}
        </button>
      </div>
    </form>
  );
}
