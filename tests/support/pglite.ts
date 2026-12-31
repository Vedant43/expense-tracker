import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { inject } from 'vitest';

// The simulated browser (jsdom) replaces Uint8Array with its own, and PGlite then
// rejects Node's buffers. Buffer extends Node's version, so take it back from there.
globalThis.Uint8Array = Object.getPrototypeOf(Buffer) as Uint8ArrayConstructor;

/** PGlite is the real PostgreSQL engine running inside the test process. */
export async function openPglite(): Promise<PGlite> {
  const copy = await readFile(inject('emptyDatabaseFile'));
  return PGlite.create({ loadDataDir: new Blob([copy]) });
}
