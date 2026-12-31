import { useQueryClient } from '@tanstack/react-query';
import type { Person } from '../../shared/api.ts';
import { callApi } from '../api/client.ts';
import { NameButton } from '../components/NameButton.tsx';
import { newId } from '../newId.ts';

interface NamePersonProps {
  label: string;
  /** Given when renaming. Without it, a new person is added. */
  person?: Pick<Person, 'id' | 'name'>;
  onSaved?: (id: string) => void;
}

export function NamePerson({ label, person, onSaved }: NamePersonProps) {
  const queryClient = useQueryClient();

  async function save(name: string) {
    const id = person?.id ?? newId();
    await callApi('PUT', '/people', { id, name });
    await queryClient.invalidateQueries();
    onSaved?.(id);
  }

  return <NameButton label={label} save={save} {...(person && { currentName: person.name })} />;
}
