import { useQuery } from '@tanstack/react-query';
import type { Refund } from '../../shared/api.ts';
import { callApi } from '../api/client.ts';

/** The refunds of one expense, oldest first. */
export function useRefunds(billId: string) {
  return useQuery({
    queryKey: ['refunds', billId],
    queryFn: () => callApi<Refund[]>('GET', `/refunds?bill=${billId}`),
  });
}
