import { Hono } from 'hono';
import type { SignedInEnv } from '../auth/routes.ts';
import { runAsUser, type Database } from '../database/connection.ts';
import type { LocalTimeEnv } from '../localTime.ts';
import { monthSchema, readValue } from '../requestValues.ts';
import { getHomeSummary } from './home.ts';
import { getLists } from './lists.ts';

export function createOverviewRoutes(database: Database) {
  const routes = new Hono<SignedInEnv & LocalTimeEnv>();

  routes.get('/lists', async (c) => c.json(await runAsUser(database, c.get('user').id, getLists)));

  routes.get('/home', async (c) => {
    const currentMonth = c.get('localNow').slice(0, 7);
    const month = readValue(monthSchema, c.req.query('month') ?? currentMonth);
    const summary = await runAsUser(database, c.get('user').id, (tx) =>
      getHomeSummary(tx, month, currentMonth),
    );
    return c.json(summary);
  });

  return routes;
}
