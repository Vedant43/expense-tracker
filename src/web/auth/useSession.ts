import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError, callApi } from '../api/client.ts';

export interface Session {
  username: string;
}

export interface Credentials {
  username: string;
  password: string;
}

const SESSION_KEY = ['session'];

/** The signed-in user, or null when nobody is signed in. */
async function fetchSession(): Promise<Session | null> {
  try {
    return await callApi<Session>('GET', '/me');
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}

export function useSession() {
  return useQuery({ queryKey: SESSION_KEY, queryFn: fetchSession });
}

export function useSignIn() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (credentials: Credentials) => callApi('POST', '/sign-in', credentials),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: SESSION_KEY }),
  });
}

export function useSignOut() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => callApi('POST', '/sign-out'),
    onSuccess: () => {
      queryClient.setQueryData(SESSION_KEY, null);
      // Forget everything else that was loaded, so the next user never sees it.
      queryClient.removeQueries({ predicate: ({ queryKey }) => queryKey[0] !== SESSION_KEY[0] });
    },
  });
}
