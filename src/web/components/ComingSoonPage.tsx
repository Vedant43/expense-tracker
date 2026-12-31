import { PageHeader } from './PageHeader.tsx';

/** Holds the place of a screen that is not built yet. */
export function ComingSoonPage({ title }: { title: string }) {
  return (
    <>
      <PageHeader title={title} />
      <p className="muted">This screen is not built yet.</p>
    </>
  );
}
