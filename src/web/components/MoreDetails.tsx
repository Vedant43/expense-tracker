import { useState, type ReactNode } from 'react';

interface MoreDetailsProps {
  summary: string;
  /** For something already filled in, which should not be hidden. */
  startsOpen?: boolean;
  children: ReactNode;
}

/** Optional parts of a form, folded away until needed. */
export function MoreDetails({ summary, startsOpen = false, children }: MoreDetailsProps) {
  // Only the first value counts, so filling something in never opens or closes it.
  const [isOpenAtFirst] = useState(startsOpen);
  return (
    <details className="more" open={isOpenAtFirst}>
      <summary>{summary}</summary>
      {children}
    </details>
  );
}
