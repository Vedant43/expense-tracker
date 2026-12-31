import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { History } from '../../shared/api.ts';
import { callApi } from '../api/client.ts';

export interface HistoryFilter {
  month: string;
  /** An entry type, "payment" for repayments, or empty for every type. */
  type: string;
  /** Searches every month when it is not empty. */
  text: string;
  /** So do these. */
  place: string;
  tag: string;
}

export const coversEveryMonth = ({ text, place, tag }: Omit<HistoryFilter, 'month' | 'type'>) =>
  text !== '' || place !== '' || tag !== '';

export function useHistory({ month, ...filter }: HistoryFilter) {
  const query = new URLSearchParams(coversEveryMonth(filter) ? {} : { month });
  for (const [name, value] of Object.entries(filter)) {
    if (value) query.set(name, value);
  }

  return useQuery({
    queryKey: ['history', query.toString()],
    queryFn: () => callApi<History>('GET', `/entries?${query.toString()}`),
    placeholderData: keepPreviousData,
  });
}
