import { Hono } from 'hono';
import { z } from 'zod';
import type { SignedInEnv } from '../auth/routes.ts';
import { runAsUser, type Database } from '../database/connection.ts';
import { notFound } from '../errors.ts';
import { idSchema, readBody, readValue } from '../requestValues.ts';
import { getPeopleWithBalances, getPersonDetails } from './balances.ts';
import { savePerson } from './service.ts';

const personSchema = z.strictObject({
  id: z.uuid(),
  name: z
    .string()
    .trim()
    .min(1, 'Enter a name.')
    .max(60, 'Keep the name to 60 characters or fewer.'),
});

export function createPeopleRoutes(database: Database) {
  const routes = new Hono<SignedInEnv>();

  routes.get('/', async (c) =>
    c.json(await runAsUser(database, c.get('user').id, getPeopleWithBalances)),
  );

  routes.get('/:id', async (c) => {
    const id = readValue(idSchema, c.req.param('id'));
    const person = await runAsUser(database, c.get('user').id, (tx) => getPersonDetails(tx, id));
    if (!person) throw notFound();
    return c.json(person);
  });

  routes.put('/', async (c) => {
    const person = readBody(personSchema, await c.req.json());
    await savePerson(database, c.get('user').id, person);
    return c.body(null, 204);
  });

  return routes;
}
