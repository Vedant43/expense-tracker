import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { HomeSummary } from '../../shared/api.ts';
import { callApi } from '../api/client.ts';

/** While another month loads, the previous one stays on the screen. */
export function useHome(month: string) {
  return useQuery({
    queryKey: ['home', month],
    queryFn: () => callApi<HomeSummary>('GET', `/home?month=${month}`),
    placeholderData: keepPreviousData,
  });
}
