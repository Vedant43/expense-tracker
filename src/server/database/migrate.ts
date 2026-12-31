import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Database } from './connection.ts';

const MIGRATIONS_FOLDER = join(import.meta.dirname, '../../../db/migrations');
/** Any fixed number works, as long as every copy of the program uses the same one. */
const MIGRATION_LOCK = 7262;

/** Runs each SQL file once, in order. Returns the names of the files it ran. */
export async function migrate(database: Database): Promise<string[]> {
  const files = await readdir(MIGRATIONS_FOLDER);
  const migrations = files.filter((name) => name.endsWith('.sql')).sort();

  return database.transaction(async (tx) => {
    // Stops two copies of the program from migrating at the same moment.
    await tx.execute(`SELECT pg_advisory_xact_lock(${MIGRATION_LOCK})`);
    await tx.execute(`
      CREATE TABLE IF NOT EXISTS migrations (
        name       text PRIMARY KEY,
        applied_at timestamptz NOT NULL DEFAULT now()
      )`);

    const applied = await tx.query<{ name: string }>('SELECT name FROM migrations');
    const appliedNames = new Set(applied.map((row) => row.name));
    const pending = migrations.filter((name) => !appliedNames.has(name));

    for (const name of pending) {
      await tx.execute(await readFile(join(MIGRATIONS_FOLDER, name), 'utf8'));
      await tx.query('INSERT INTO migrations (name) VALUES ($1)', [name]);
    }
    return pending;
  });
}
