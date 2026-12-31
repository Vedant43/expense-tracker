import { keepPreviousData, skipToken, useQuery } from '@tanstack/react-query';
import type { Insights } from '../../shared/api.ts';
import { callApi } from '../api/client.ts';
import type { Period } from './periods.ts';

/** Without a period, nothing is loaded. */
export function useInsights(period: Period | undefined) {
  return useQuery({
    queryKey: ['insights', period],
    queryFn: period
      ? () => callApi<Insights>('GET', `/insights?from=${period.from}&to=${period.to}`)
      : skipToken,
    placeholderData: keepPreviousData,
  });
}
