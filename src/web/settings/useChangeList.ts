import { useMutation, useQueryClient } from '@tanstack/react-query';
import { callApi } from '../api/client.ts';

export type ListName = 'accounts' | 'categories' | 'subcategories';

interface Change {
  method: 'PUT' | 'DELETE';
  path: string;
  body?: unknown;
}

/** Changes a list, then loads everything again, because names appear on every screen. */
export function useChangeList(onDone?: () => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ method, path, body }: Change) => callApi(method, `/lists/${path}`, body),
    onSuccess: async () => {
      await queryClient.invalidateQueries();
      onDone?.();
    },
  });
}
