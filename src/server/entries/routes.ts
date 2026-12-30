import { Hono } from 'hono';
import type { SignedInEnv } from '../auth/routes.ts';
import { runAsUser, type Database } from '../database/connection.ts';
import { RequestError } from '../errors.ts';
import type { LocalTimeEnv } from '../localTime.ts';
import {
  entryTypeSchema,
  idSchema,
  monthSchema,
  readValue,
  versionSchema,
} from '../requestValues.ts';
import { findEntries, findEntry, type EntryFilter } from './queries.ts';
import { parseEntry } from './schema.ts';
import { deleteEntry, saveEntry } from './service.ts';

const MAX_SEARCH_LENGTH = 100;

export function createEntryRoutes(database: Database) {
  const routes = new Hono<SignedInEnv & LocalTimeEnv>();

  routes.get('/', async (c) => {
    const { month, type, text } = c.req.query();
    const filter: EntryFilter = {};
    if (month) filter.month = readValue(monthSchema, month);
    if (type) filter.type = readValue(entryTypeSchema, type);
    if (text?.trim()) filter.text = text.trim().slice(0, MAX_SEARCH_LENGTH);

    const userId = c.get('user').id;
    return c.json(await runAsUser(database, userId, (tx) => findEntries(tx, filter)));
  });

  routes.get('/:type/:id', async (c) => {
    const type = readValue(entryTypeSchema, c.req.param('type'));
    const id = readValue(idSchema, c.req.param('id'));
    const userId = c.get('user').id;
    const entry = await runAsUser(database, userId, (tx) => findEntry(tx, type, id));
    if (!entry) {
      const message = 'This entry does not exist. It may have been deleted.';
      throw new RequestError(404, 'NOT_FOUND', message);
    }
    return c.json(entry);
  });

  routes.put('/', async (c) => {
    const entry = parseEntry(await c.req.json(), c.get('localNow'));
    return c.json(await saveEntry(database, c.get('user').id, entry));
  });

  routes.delete('/:type/:id', async (c) => {
    await deleteEntry(database, c.get('user').id, {
      type: readValue(entryTypeSchema, c.req.param('type')),
      id: readValue(idSchema, c.req.param('id')),
      version: readValue(versionSchema, c.req.query('version')),
    });
    return c.body(null, 204);
  });

  return routes;
}
