import { Hono } from 'hono';
import { z } from 'zod';
import type { SignedInEnv } from '../auth/routes.ts';
import type { Database } from '../database/connection.ts';
import { RequestError } from '../errors.ts';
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

  routes.put('/', async (c) => {
    const result = personSchema.safeParse(await c.req.json());
    if (!result.success) {
      throw new RequestError(400, 'INVALID', result.error.issues[0]!.message, 'name');
    }
    await savePerson(database, c.get('user').id, result.data);
    return c.body(null, 204);
  });

  return routes;
}
