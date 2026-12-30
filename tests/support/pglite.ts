import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { inject } from 'vitest';

/** PGlite is the real PostgreSQL engine running inside the test process. */
export async function openPglite(): Promise<PGlite> {
  const copy = await readFile(inject('emptyDatabaseFile'));
  return PGlite.create({ loadDataDir: new Blob([copy]) });
}
