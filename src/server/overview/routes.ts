import { Hono } from 'hono';
import { z } from 'zod';
import type { SignedInEnv } from '../auth/routes.ts';
import { runAsUser, type Database } from '../database/connection.ts';
import type { LocalTimeEnv } from '../localTime.ts';
import { monthSchema, readValue } from '../requestValues.ts';
import { getHomeSummary } from './home.ts';
import { getInsights } from './insights.ts';
import { getLists } from './lists.ts';

const rangeSchema = z
  .object({ from: z.iso.date(), to: z.iso.date() })
  .refine(({ from, to }) => from <= to);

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

  routes.get('/insights', async (c) => {
    const range = readValue(rangeSchema, c.req.query());
    return c.json(await runAsUser(database, c.get('user').id, (tx) => getInsights(tx, range)));
  });

  return routes;
}
