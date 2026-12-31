import type { ReactNode } from 'react';
import { PageHeader } from '../components/PageHeader.tsx';
import { useGoBack } from '../layout/useGoBack.ts';

/** Forms use the whole screen, without the navigation bar. */
export function EntryPageLayout({ title, children }: { title: string; children: ReactNode }) {
  const goBack = useGoBack();
  return (
    <main className="app-content">
      <PageHeader title={title}>
        <button className="button button-quiet" onClick={goBack}>
          Cancel
        </button>
      </PageHeader>
      {children}
    </main>
  );
}
