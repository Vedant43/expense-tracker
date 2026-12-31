import type { Person } from '../../shared/api.ts';
import { runAsUser, type Database, type Transaction } from '../database/connection.ts';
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
