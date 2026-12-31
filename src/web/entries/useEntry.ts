import { useQuery } from '@tanstack/react-query';
import type { Entry } from '../../shared/api.ts';
import { callApi } from '../api/client.ts';

/** Always loads the latest copy, because editing an old one would be refused. */
export function useEntry(type: string, id: string) {
  return useQuery({
    queryKey: ['entry', type, id],
    queryFn: () => callApi<Entry>('GET', `/entries/${type}/${id}`),
    gcTime: 0,
  });
}
