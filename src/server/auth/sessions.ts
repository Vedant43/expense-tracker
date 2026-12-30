import { createHash, randomBytes } from 'node:crypto';
import type { Database } from '../database/connection.ts';
import type { User } from './users.ts';

export const SESSION_DAYS = 90;

/** Only the hash is stored, so a stolen database contains no usable tokens. */
const hashToken = (token: string) => createHash('sha256').update(token).digest();

export async function createSession(database: Database, userId: string): Promise<string> {
  const token = randomBytes(32).toString('base64url');
  await database.transaction(async (tx) => {
    await tx.query('DELETE FROM sessions WHERE expires_at < now()');
    await tx.query(
      `INSERT INTO sessions (token_hash, user_id, expires_at)
       VALUES ($1, $2, now() + make_interval(days => $3))`,
      [hashToken(token), userId, SESSION_DAYS],
    );
  });
  return token;
}

export async function findSessionUser(
  database: Database,
  token: string,
): Promise<User | undefined> {
  const [user] = await database.transaction((tx) =>
    tx.query<User>(
      `SELECT u.id, u.username
         FROM sessions s
         JOIN users u ON u.id = s.user_id
        WHERE s.token_hash = $1 AND s.expires_at > now()`,
      [hashToken(token)],
    ),
  );
  return user;
}

export async function deleteSession(database: Database, token: string): Promise<void> {
  await database.transaction((tx) =>
    tx.query('DELETE FROM sessions WHERE token_hash = $1', [hashToken(token)]),
  );
}
