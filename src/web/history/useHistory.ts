import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { EntryList } from '../../shared/api.ts';
import { callApi } from '../api/client.ts';

export interface HistoryFilter {
  month: string;
  /** An entry type, or empty for every type. */
  type: string;
  /** Searches every month when it is not empty. */
  text: string;
}

export function useHistory({ month, type, text }: HistoryFilter) {
  const query = new URLSearchParams(text ? { text } : { month });
  if (type) query.set('type', type);

  return useQuery({
    queryKey: ['history', query.toString()],
    queryFn: () => callApi<EntryList>('GET', `/entries?${query.toString()}`),
    placeholderData: keepPreviousData,
  });
}
