import { Hono } from 'hono';
import type { SimilarEntry } from '../../shared/api.ts';
import type { SignedInEnv } from '../auth/routes.ts';
import { runAsUser, type Database } from '../database/connection.ts';
import { RequestError } from '../errors.ts';
import type { LocalTimeEnv } from '../localTime.ts';
import {
  entryTypeSchema,
  historyTypeSchema,
  idSchema,
  monthSchema,
  readBody,
  readValue,
  versionSchema,
} from '../requestValues.ts';
import { getHistory, type HistoryFilter } from '../overview/history.ts';
import { findEntry } from './queries.ts';
import { overpaidSchema, parseEntry } from './schema.ts';
import { deleteEntry, saveEntry } from './service.ts';
import { findSimilarEntry } from './similar.ts';

const MAX_SEARCH_LENGTH = 100;

export function createEntryRoutes(database: Database) {
  const routes = new Hono<SignedInEnv & LocalTimeEnv>();

  routes.get('/', async (c) => {
    const { month, type, text, place, tag } = c.req.query();
    const filter: HistoryFilter = {};
    if (month) filter.month = readValue(monthSchema, month);
    if (type) filter.type = readValue(historyTypeSchema, type);
    if (text?.trim()) filter.text = text.trim().slice(0, MAX_SEARCH_LENGTH);
    if (place) filter.place = place;
    if (tag) filter.tag = tag;

    const userId = c.get('user').id;
    return c.json(await runAsUser(database, userId, (tx) => getHistory(tx, filter)));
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
    const localNow = c.get('localNow');
    const entry = parseEntry(await c.req.json(), localNow);
    const decision = { choices: [], localNow };
    return c.json(await saveEntry(database, c.get('user').id, entry, decision));
  });

  /** Asked before a new entry is saved. Changes nothing. */
  routes.post('/similar', async (c) => {
    const entry = parseEntry(await c.req.json(), c.get('localNow'));
    const userId = c.get('user').id;
    const similar = await runAsUser(database, userId, (tx) => findSimilarEntry(tx, entry));
    return c.json<SimilarEntry>({ entry: similar });
  });

  /** The same save, with an answer to what happened to money paid too much. */
  routes.put('/overpaid', async (c) => {
    const localNow = c.get('localNow');
    const body = readBody(overpaidSchema, await c.req.json());
    const entry = parseEntry(body.entry, localNow);
    const decision = { choices: body.choices, localNow };
    return c.json(await saveEntry(database, c.get('user').id, entry, decision));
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
