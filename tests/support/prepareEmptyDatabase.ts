import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import type { TestProject } from 'vitest/node';

declare module 'vitest' {
  interface ProvidedContext {
    emptyDatabaseFile: string;
  }
}

/**
 * Creating an empty PGlite database takes seconds, and loading a saved one does
 * not. So create it once before all tests, and let each test file load a copy.
 */
export default async function prepareEmptyDatabase(project: TestProject) {
  const folder = await mkdtemp(join(tmpdir(), 'hisaab-tests-'));
  const file = join(folder, 'empty-database.tar');

  const database = await PGlite.create();
  const copy = await database.dumpDataDir('none');
  await database.close();
  await writeFile(file, Buffer.from(await copy.arrayBuffer()));
  project.provide('emptyDatabaseFile', file);

  return () => rm(folder, { recursive: true });
}
