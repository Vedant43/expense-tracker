import { randomBytes } from 'node:crypto';
import type { Database } from '../database/connection.ts';
import { hashPassword, verifyPassword } from './passwords.ts';

export interface User {
  id: string;
  username: string;
}

export const normalizeUsername = (username: string) => username.trim().toLowerCase();

/** Creates a user with the default accounts and categories. */
export async function createUser(
  database: Database,
  username: string,
  password: string,
): Promise<void> {
  const passwordHash = await hashPassword(password);
  await database.transaction(async (tx) => {
    const [user] = await tx.query<{ id: string }>(
      'INSERT INTO users (username, password_hash) VALUES ($1, $2) RETURNING id',
      [normalizeUsername(username), passwordHash],
    );
    await tx.query('SELECT create_default_lists($1)', [user!.id]);
  });
}

/** Also signs the user out on every device. Returns false when there is no such user. */
export async function resetPassword(
  database: Database,
  username: string,
  password: string,
): Promise<boolean> {
  const passwordHash = await hashPassword(password);
  return database.transaction(async (tx) => {
    const [user] = await tx.query<{ id: string }>(
      'UPDATE users SET password_hash = $2 WHERE username = $1 RETURNING id',
      [normalizeUsername(username), passwordHash],
    );
    if (!user) return false;
    await tx.query('DELETE FROM sessions WHERE user_id = $1', [user.id]);
    return true;
  });
}

let placeholderHash: Promise<string> | undefined;

/** Returns undefined when the name or the password is wrong. */
export async function findUserByPassword(
  database: Database,
  username: string,
  password: string,
): Promise<User | undefined> {
  const [row] = await database.transaction((tx) =>
    tx.query<User & { password_hash: string }>(
      'SELECT id, username, password_hash FROM users WHERE username = $1',
      [normalizeUsername(username)],
    ),
  );

  // Unknown names take just as long, so the response time does not reveal who exists.
  placeholderHash ??= hashPassword(randomBytes(16).toString('hex'));
  const isCorrect = await verifyPassword(password, row?.password_hash ?? (await placeholderHash));
  return row && isCorrect ? { id: row.id, username: row.username } : undefined;
}
