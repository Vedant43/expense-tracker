import type { Person } from '../../shared/api.ts';
import {
  isStillInUseError,
  runAsUser,
  type Database,
  type Transaction,
} from '../database/connection.ts';
import { RequestError } from '../errors.ts';

export function getPeople(tx: Transaction): Promise<Person[]> {
  return tx.query<Person>('SELECT id, name, archived FROM people ORDER BY lower(name), id');
}

/** Adds a person, or renames them. Sending the same save again changes nothing. */
export async function savePerson(
  database: Database,
  userId: string,
  { id, name }: Pick<Person, 'id' | 'name'>,
): Promise<void> {
  await runAsUser(database, userId, async (tx) => {
    const [namesake] = await tx.query(
      'SELECT id FROM people WHERE lower(name) = lower($1) AND id <> $2',
      [name, id],
    );
    if (namesake) {
      const message = `You already have someone called ${name}.`;
      throw new RequestError(409, 'NAME_TAKEN', message, 'name');
    }
    await tx.query(
      `INSERT INTO people (user_id, id, name) VALUES ($1, $2, $3)
       ON CONFLICT (id) DO UPDATE SET name = excluded.name`,
      [userId, id, name],
    );
  });
}

/** Archived people keep their history, but are not offered on new entries. */
export async function setPersonArchived(
  database: Database,
  userId: string,
  id: string,
  archived: boolean,
): Promise<void> {
  await runAsUser(database, userId, (tx) =>
    tx.query('UPDATE people SET archived = $2 WHERE id = $1', [id, archived]),
  );
}

/** The database itself refuses to delete somebody who is on a saved entry. */
export async function deletePerson(database: Database, userId: string, id: string): Promise<void> {
  try {
    await runAsUser(database, userId, (tx) => tx.query('DELETE FROM people WHERE id = $1', [id]));
  } catch (error) {
    if (!isStillInUseError(error)) throw error;
    const message = 'This person is on saved entries. Archive them instead.';
    throw new RequestError(409, 'IN_USE', message);
  }
}
