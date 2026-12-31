import { useQuery } from '@tanstack/react-query';
import type { Lists } from '../../shared/api.ts';
import { callApi } from '../api/client.ts';

/** Accounts, categories and texts used before. */
export function useLists() {
  return useQuery({ queryKey: ['lists'], queryFn: () => callApi<Lists>('GET', '/lists') });
}
