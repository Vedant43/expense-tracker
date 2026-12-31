import type { ReactNode } from 'react';
import type { Lists } from '../../shared/api.ts';
import { QueryStatus } from '../components/QueryStatus.tsx';
import { useLists } from '../lists/useLists.ts';

/** Shows a screen once the lists have loaded. */
export function WithLists({ children }: { children: (lists: Lists) => ReactNode }) {
  const lists = useLists();
  if (lists.data) return children(lists.data);
  return <QueryStatus error={lists.error} onRetry={() => void lists.refetch()} />;
}
