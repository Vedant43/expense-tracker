import { Hono } from 'hono';
import { z } from 'zod';
import { ME } from '../../money/index.ts';
import type { SignedInEnv } from '../auth/routes.ts';
import { runAsUser, type Database } from '../database/connection.ts';
import { choicesSchema } from '../entries/schema.ts';
import type { LocalTimeEnv } from '../localTime.ts';
import {
  amountSchema,
  happenedAtSchema,
  idSchema,
  readBody,
  readValue,
  refuseFuture,
} from '../requestValues.ts';
import { findRefunds } from './queries.ts';
import { deleteRefund, saveRefund } from './service.ts';

const personSchema = z.union([z.literal(ME), z.uuid()]);

const refundSchema = z.strictObject({
  id: z.uuid(),
  billId: z.uuid(),
  happenedAt: happenedAtSchema,
  amount: amountSchema,
  receivedBy: personSchema,
  accountId: z.uuid({ error: 'Choose an account.' }).nullable(),
  shareReductions: z
    .array(z.strictObject({ person: personSchema, amount: z.int().min(0) }))
    .min(1)
    .max(50),
  /** Says what happened to money that is now paid too much. */
  choices: choicesSchema,
});

export function createRefundRoutes(database: Database) {
  const routes = new Hono<SignedInEnv & LocalTimeEnv>();

  routes.get('/', async (c) => {
    const billId = readValue(idSchema, c.req.query('bill'));
    return c.json(await runAsUser(database, c.get('user').id, (tx) => findRefunds(tx, billId)));
  });

  routes.put('/', async (c) => {
    const localNow = c.get('localNow');
    const { choices, ...refund } = readBody(refundSchema, await c.req.json());
    refuseFuture(refund.happenedAt, localNow);
    await saveRefund(database, c.get('user').id, refund, { choices, localNow });
    return c.body(null, 204);
  });

  routes.delete('/:id', async (c) => {
    const id = readValue(idSchema, c.req.param('id'));
    const decision = { choices: [], localNow: c.get('localNow') };
    await deleteRefund(database, c.get('user').id, id, decision);
    return c.body(null, 204);
  });

  return routes;
}
