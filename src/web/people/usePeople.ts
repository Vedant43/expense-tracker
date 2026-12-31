import { useQuery } from '@tanstack/react-query';
import type { PersonBalance, PersonDetails } from '../../shared/api.ts';
import { callApi } from '../api/client.ts';

export function usePeople() {
  return useQuery({
    queryKey: ['people'],
    queryFn: () => callApi<PersonBalance[]>('GET', '/people'),
  });
}

export function usePerson(id: string) {
  return useQuery({
    queryKey: ['people', id],
    queryFn: () => callApi<PersonDetails>('GET', `/people/${id}`),
  });
}
