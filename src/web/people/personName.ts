import { ME } from '../../money/index.ts';
import type { Person } from '../../shared/api.ts';

export function getPersonName(people: Person[], id: string): string {
  if (id === ME) return 'Me';
  return people.find((person) => person.id === id)?.name ?? 'Unknown';
}
