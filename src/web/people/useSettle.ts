import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { Settlement } from '../../shared/api.ts';
import { callApi } from '../api/client.ts';

/** Records a settlement, then loads every total again. */
export function useSettle(onSettled: () => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (settlement: Settlement) => callApi('PUT', '/settlements', settlement),
    onSuccess: async () => {
      await queryClient.invalidateQueries();
      onSettled();
    },
  });
}
