import { Hono } from 'hono';
import { z } from 'zod';
import type { SignedInEnv } from '../auth/routes.ts';
import type { Database } from '../database/connection.ts';
import type { LocalTimeEnv } from '../localTime.ts';
import { idSchema, readBody, readValue } from '../requestValues.ts';
import { parseSettlement, reallocateSchema } from './schema.ts';
import { deleteSettlement, reallocatePayment, saveSettlement } from './service.ts';

const typeSchema = z.enum(['payment', 'set_off', 'forgiveness']);

export function createSettlementRoutes(database: Database) {
  const routes = new Hono<SignedInEnv & LocalTimeEnv>();

  routes.put('/', async (c) => {
    const settlement = parseSettlement(await c.req.json(), c.get('localNow'));
    await saveSettlement(database, c.get('user').id, settlement);
    return c.body(null, 204);
  });

  routes.put('/payment/:id/allocations', async (c) => {
    const id = readValue(idSchema, c.req.param('id'));
    const { allocations } = readBody(reallocateSchema, await c.req.json());
    await reallocatePayment(database, c.get('user').id, id, allocations);
    return c.body(null, 204);
  });

  routes.delete('/:type/:id', async (c) => {
    const type = readValue(typeSchema, c.req.param('type'));
    const id = readValue(idSchema, c.req.param('id'));
    await deleteSettlement(database, c.get('user').id, type, id);
    return c.body(null, 204);
  });

  return routes;
}
